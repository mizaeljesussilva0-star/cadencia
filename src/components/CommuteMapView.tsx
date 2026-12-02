/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import {
  Car,
  Clock,
  Compass,
  Footprints,
  Gauge,
  Home,
  MapPin,
  Navigation,
  Search,
  ShoppingCart,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { CommuteConfig, SavedLocation, TravelModeId } from '../types';
import {
  computeDeparturePlan,
  DEFAULT_MODE_SPEED_KMH,
  TRAVEL_MODE_LABELS,
  type RouteMetrics,
} from '../utils/commutePlanner';

interface CommuteMapViewProps {
  commute: CommuteConfig;
  currentTimeStr: string;
  onUpdateCommute: (next: CommuteConfig) => void;
}

type PinTarget = 'home' | 'supermarket';

const DEFAULT_CENTER = { lat: -23.55052, lng: -46.633308 };

function dispatchQuotaIfLimited(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

interface PlaceSearchInputProps {
  id: string;
  label: string;
  placeholder: string;
  currentLabel?: string;
  onSelectLocation: (loc: SavedLocation) => void;
}

const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  id,
  label,
  placeholder,
  currentLabel,
  onSelectLocation,
}) => {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [isSearching, setIsSearching] = useState(false);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        setIsSearching(true);
        const res =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
          });
        setSuggestions(res.suggestions || []);
      } catch (err) {
        dispatchQuotaIfLimited(err);
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placesLib, query]);

  const handleChooseSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
      });
      if (place.location) {
        const displayLabel =
          place.displayName ||
          place.formattedAddress ||
          suggestion.placePrediction.text.text;
        onSelectLocation({
          label: displayLabel,
          lat: place.location.lat(),
          lng: place.location.lng(),
          placeId: place.id,
          cachedAt: new Date().toISOString(),
        });
      }
      setQuery('');
      setSuggestions([]);
      sessionTokenRef.current = null;
    } catch (err) {
      dispatchQuotaIfLimited(err);
    }
  };

  return (
    <div className="relative space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={currentLabel || placeholder}
          className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
        />
      </div>

      {(isSearching || suggestions.length > 0) && (
        <ul className="absolute left-0 right-0 z-20 mt-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {isSearching && suggestions.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              Buscando endereços...
            </li>
          ) : (
            suggestions.map((sug, idx) => (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => void handleChooseSuggestion(sug)}
                  className="w-full text-left px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {sug.placePrediction?.text.text}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

interface RouteLayerProps {
  home: SavedLocation | null;
  supermarket: SavedLocation | null;
  travelMode: TravelModeId;
  onRouteComputed: (metrics: RouteMetrics | null, errorMsg: string | null) => void;
}

const RouteLayer: React.FC<RouteLayerProps> = ({
  home,
  supermarket,
  travelMode,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map) return;

    if (home && !supermarket) {
      map.panTo({ lat: home.lat, lng: home.lng });
      map.setZoom(15);
    } else if (supermarket && !home) {
      map.panTo({ lat: supermarket.lat, lng: supermarket.lng });
      map.setZoom(15);
    }
  }, [map, home, supermarket]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!routesLib || !map || !home || !supermarket) {
      onRouteComputed(null, null);
      return;
    }

    let cancelled = false;

    const request = {
      origin: { lat: home.lat, lng: home.lng },
      destination: { lat: supermarket.lat, lng: supermarket.lng },
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const routeClass = routesLib.Route as unknown as {
      computeRoutes: (req: typeof request) => Promise<{
        routes: Array<{
          distanceMeters?: number;
          durationMillis?: number;
          viewport?: google.maps.LatLngBounds;
          createPolylines: () => google.maps.Polyline[];
        }>;
      }>;
    };

    routeClass
      .computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        const routes = res.routes || [];
        if (routes.length === 0) {
          onRouteComputed(
            null,
            'Não foi possível traçar rota viária; usando distância estimada em linha reta.'
          );
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#0F766E',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 60);
        }

        onRouteComputed(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
            isEstimated: false,
          },
          null
        );
      })
      .catch((err) => {
        if (cancelled) return;
        dispatchQuotaIfLimited(err);
        onRouteComputed(
          null,
          'Rota viária indisponível para este modo ou ponto; calculando distância e velocidade estimadas.'
        );
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, home, supermarket, travelMode, onRouteComputed]);

  return null;
};

interface CommuteInnerProps extends CommuteMapViewProps {}

const CommuteInner: React.FC<CommuteInnerProps> = ({
  commute,
  currentTimeStr,
  onUpdateCommute,
}) => {
  const apiStatus = useApiLoadingStatus();
  const [pinTarget, setPinTarget] = useState<PinTarget>(
    commute.home ? 'supermarket' : 'home'
  );
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [openInfo, setOpenInfo] = useState<PinTarget | null>(null);

  const [homeMarkerRef, setHomeMarkerRef] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [marketMarkerRef, setMarketMarkerRef] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const handleRouteComputed = useCallback(
    (metrics: RouteMetrics | null, errorMsg: string | null) => {
      setRouteMetrics(metrics);
      setRouteNotice(errorMsg);
    },
    []
  );

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;

      const coordsLabel = `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}`;
      const loc: SavedLocation = {
        label:
          pinTarget === 'home'
            ? `Casa (${coordsLabel})`
            : `Supermercado (${coordsLabel})`,
        lat: latLng.lat,
        lng: latLng.lng,
        cachedAt: new Date().toISOString(),
      };

      if (pinTarget === 'home') {
        onUpdateCommute({ ...commute, home: loc });
        if (!commute.supermarket) setPinTarget('supermarket');
      } else {
        onUpdateCommute({ ...commute, supermarket: loc });
      }
      setGeoNotice(null);
    },
    [pinTarget, commute, onUpdateCommute]
  );

  const handleUseMyGpsForHome = () => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocalização não suportada neste navegador.');
      return;
    }
    setGeoNotice('Obtendo sua localização atual...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        onUpdateCommute({
          ...commute,
          home: {
            label: `Minha Casa (GPS ${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            lat,
            lng,
            cachedAt: new Date().toISOString(),
          },
        });
        setGeoNotice(null);
        if (!commute.supermarket) setPinTarget('supermarket');
      },
      () => {
        setGeoNotice(
          'Não foi possível acessar o GPS. Pesquise o endereço ou clique no mapa para marcar sua casa.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const plan = useMemo(
    () => computeDeparturePlan(commute, routeMetrics, currentTimeStr),
    [commute, routeMetrics, currentTimeStr]
  );

  const initialCenter = commute.home
    ? { lat: commute.home.lat, lng: commute.home.lng }
    : commute.supermarket
    ? { lat: commute.supermarket.lat, lng: commute.supermarket.lng }
    : DEFAULT_CENTER;

  const mapsFailed =
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="space-y-6">
      {/* Departure Plan Result Banner */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        {plan ? (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums font-medium text-teal-700 dark:text-teal-400">
                  Agora: {currentTimeStr}
                </span>
                <span aria-hidden="true">·</span>
                <span>Chegada alvo: {commute.desiredArrivalTime}</span>
                <span aria-hidden="true">·</span>
                <span>Margem: {commute.safetyBufferMinutes} min</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
                {plan.status === 'atrasado'
                  ? `Saia agora (horário ideal era ${plan.recommendedDepartureTime})`
                  : `Saia de casa às ${plan.recommendedDepartureTime}`}
              </h2>

              <p className="text-sm text-slate-600 dark:text-slate-300">
                {plan.status === 'atrasado' && plan.requiredSpeedKmhIfLeavingNow
                  ? `Para chegar às ${commute.desiredArrivalTime} saindo agora, seria necessário manter ${plan.requiredSpeedKmhIfLeavingNow} km/h. Limite sem margem: ${plan.latestDepartureTime}.`
                  : plan.status === 'sair_em_breve'
                  ? `Faltam ${plan.minutesUntilRecommended} min para o horário ideal de saída. Limite máximo: ${plan.latestDepartureTime}.`
                  : `Você chega com ${commute.safetyBufferMinutes} min de folga. Limite sem margem: ${plan.latestDepartureTime}.`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-6 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span>Distância</span>
                </div>
                <div className="text-lg sm:text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-1 whitespace-nowrap">
                  {plan.distanceKm.toFixed(2)} km
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
                  <span>Duração</span>
                </div>
                <div className="text-lg sm:text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-1 whitespace-nowrap">
                  {plan.travelMinutes} min
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span>Velocidade</span>
                </div>
                <div className="text-lg sm:text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-1 whitespace-nowrap">
                  {plan.averageSpeedKmh} km/h
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Marque sua Casa e o Supermercado no Mapa
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Busque os endereços abaixo ou clique diretamente no mapa para calcular distância,
                velocidade média e a hora ideal de saída sem atraso.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseMyGpsForHome}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Navigation className="w-4 h-4" />
              <span>Usar meu GPS como Casa</span>
            </button>
          </div>
        )}
      </section>

      {/* Main Split: Controls + Interactive Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                1. Pontos do Trajeto
              </h3>
              <button
                type="button"
                onClick={handleUseMyGpsForHome}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 min-h-[32px]"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>GPS na Casa</span>
              </button>
            </div>

            {/* Active click-on-map target */}
            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
              role="group"
              aria-label="Selecionar qual pino marcar ao clicar no mapa"
            >
              <button
                type="button"
                onClick={() => setPinTarget('home')}
                aria-pressed={pinTarget === 'home'}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  pinTarget === 'home'
                    ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>Marcar Casa</span>
              </button>
              <button
                type="button"
                onClick={() => setPinTarget('supermarket')}
                aria-pressed={pinTarget === 'supermarket'}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  pinTarget === 'supermarket'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Marcar Mercado</span>
              </button>
            </div>

            <PlaceSearchInput
              id="search-home-place"
              label="Buscar endereço da Casa"
              placeholder="Digite rua, bairro ou CEP da sua casa"
              currentLabel={commute.home?.label}
              onSelectLocation={(loc) =>
                onUpdateCommute({ ...commute, home: loc })
              }
            />

            <PlaceSearchInput
              id="search-market-place"
              label="Buscar Supermercado"
              placeholder="Ex: Supermercado, Atacadão, Carrefour..."
              currentLabel={commute.supermarket?.label}
              onSelectLocation={(loc) =>
                onUpdateCommute({ ...commute, supermarket: loc })
              }
            />

            {/* Selected Pins Summary */}
            <div className="space-y-2 pt-1 text-xs">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    {commute.home ? commute.home.label : 'Casa não marcada'}
                  </span>
                </div>
                {commute.home && (
                  <button
                    type="button"
                    aria-label="Limpar localização da Casa"
                    onClick={() => onUpdateCommute({ ...commute, home: null })}
                    className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <ShoppingCart className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    {commute.supermarket
                      ? commute.supermarket.label
                      : 'Supermercado não marcado'}
                  </span>
                </div>
                {commute.supermarket && (
                  <button
                    type="button"
                    aria-label="Limpar localização do Supermercado"
                    onClick={() =>
                      onUpdateCommute({ ...commute, supermarket: null })
                    }
                    className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 2. Horário, Transporte e Velocidade */}
          <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              2. Horário de Chegada & Velocidade
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Chegar no mercado às
                </span>
                <input
                  type="time"
                  value={commute.desiredArrivalTime}
                  onChange={(e) =>
                    onUpdateCommute({
                      ...commute,
                      desiredArrivalTime: e.target.value,
                    })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Margem de segurança (min)
                </span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step={5}
                  value={commute.safetyBufferMinutes}
                  onChange={(e) =>
                    onUpdateCommute({
                      ...commute,
                      safetyBufferMinutes: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="space-y-1.5 text-xs">
              <span className="block font-medium text-slate-700 dark:text-slate-300">
                Meio de transporte
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'DRIVING', label: 'Carro', icon: Car },
                    { id: 'TWO_WHEELER', label: 'Moto', icon: Gauge },
                    { id: 'BICYCLING', label: 'Bicicleta', icon: Compass },
                    { id: 'WALKING', label: 'A pé', icon: Footprints },
                    { id: 'TRANSIT', label: 'Ônibus', icon: Clock },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = commute.travelMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        onUpdateCommute({
                          ...commute,
                          travelMode: mode.id,
                          customSpeedKmh: DEFAULT_MODE_SPEED_KMH[mode.id],
                        })
                      }
                      aria-pressed={active}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700 dark:bg-teal-600 dark:border-teal-600'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={commute.useCustomSpeed}
                  onChange={(e) =>
                    onUpdateCommute({
                      ...commute,
                      useCustomSpeed: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Definir minha velocidade média manualmente (km/h)</span>
              </label>

              {commute.useCustomSpeed && (
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={4}
                    max={90}
                    step={1}
                    aria-label="Velocidade média em km/h"
                    value={commute.customSpeedKmh}
                    onChange={(e) =>
                      onUpdateCommute({
                        ...commute,
                        customSpeedKmh: Number(e.target.value),
                      })
                    }
                    className="flex-1 accent-teal-700"
                  />
                  <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 w-16 text-right">
                    {commute.customSpeedKmh} km/h
                  </span>
                </div>
              )}
            </div>
          </div>

          {geoNotice && (
            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg p-3">
              {geoNotice}
            </p>
          )}
          {routeNotice && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              {routeNotice}
            </p>
          )}
        </section>

        {/* Right Interactive Google Map */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Modo do clique no mapa:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {pinTarget === 'home' ? 'Marcando Casa' : 'Marcando Supermercado'}
              </strong>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {TRAVEL_MODE_LABELS[commute.travelMode]}
            </span>
          </div>

          {mapsFailed ? (
            <div className="h-[380px] sm:h-[460px] lg:h-[520px] flex flex-col items-center justify-center p-6 text-center space-y-2 bg-slate-50 dark:bg-slate-950">
              <AlertTriangle className="w-8 h-8 text-amber-600" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Mapa indisponível no momento
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                Não foi possível carregar o Google Maps agora. Verifique a chave de API nas variáveis
                de ambiente do Netlify ou a cota de uso.
              </p>
            </div>
          ) : (
            <div className="h-[380px] sm:h-[460px] lg:h-[520px] w-full">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={initialCenter}
                defaultZoom={13}
                gestureHandling="greedy"
                onClick={handleMapClick}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {commute.home && (
                  <>
                    <AdvancedMarker
                      ref={setHomeMarkerRef}
                      position={{ lat: commute.home.lat, lng: commute.home.lng }}
                      title="Sua Casa"
                      onClick={() => setOpenInfo('home')}
                    >
                      <Pin
                        background="#0F766E"
                        borderColor="#115E59"
                        glyphColor="#FFFFFF"
                        glyphText="C"
                      />
                    </AdvancedMarker>
                    {openInfo === 'home' && homeMarkerRef && (
                      <InfoWindow
                        anchor={homeMarkerRef}
                        onCloseClick={() => setOpenInfo(null)}
                      >
                        <div className="text-xs text-slate-900">
                          <strong>Casa</strong>
                          <div>{commute.home.label}</div>
                        </div>
                      </InfoWindow>
                    )}
                  </>
                )}

                {commute.supermarket && (
                  <>
                    <AdvancedMarker
                      ref={setMarketMarkerRef}
                      position={{
                        lat: commute.supermarket.lat,
                        lng: commute.supermarket.lng,
                      }}
                      title="Supermercado"
                      onClick={() => setOpenInfo('supermarket')}
                    >
                      <Pin
                        background="#D97706"
                        borderColor="#B45309"
                        glyphColor="#FFFFFF"
                        glyphText="S"
                      />
                    </AdvancedMarker>
                    {openInfo === 'supermarket' && marketMarkerRef && (
                      <InfoWindow
                        anchor={marketMarkerRef}
                        onCloseClick={() => setOpenInfo(null)}
                      >
                        <div className="text-xs text-slate-900">
                          <strong>Supermercado</strong>
                          <div>{commute.supermarket.label}</div>
                        </div>
                      </InfoWindow>
                    )}
                  </>
                )}

                <RouteLayer
                  home={commute.home}
                  supermarket={commute.supermarket}
                  travelMode={commute.travelMode}
                  onRouteComputed={handleRouteComputed}
                />
              </GoogleMap>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export const CommuteMapView: React.FC<CommuteMapViewProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
        <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Chave do Google Maps não configurada
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Defina a variável <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> no ambiente
          (ou nas configurações do Netlify) para ativar o mapa interativo e o cálculo de rotas.
        </p>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="pt-BR"
      region="BR"
      libraries={['places', 'routes', 'marker']}
    >
      <CommuteInner {...props} />
    </APIProvider>
  );
};
