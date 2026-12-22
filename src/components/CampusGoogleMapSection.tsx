import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  X,
} from 'lucide-react';
import {
  CAMPUS_GOOGLE_MAPS_PRESETS,
  CampusMapPlaceResult,
  VEMU_CAMPUS_PRIMARY_QUERY,
  buildGoogleMapsDirectionsUrl,
  describeGeolocationError,
  formatRouteDistanceMeters,
  formatRouteDurationMillis,
  isGeolocationPolicyBlocked,
  isGoogleMapsQuotaError,
} from '../video/timeline';

const QUICK_ORIGIN_QUERIES = ['Chittoor', 'Tirupati', 'Pakala'] as const;

function isDocumentGeolocationBlockedByPolicy(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const docWithPolicy = document as Document & {
    permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
    featurePolicy?: { allowsFeature?: (feature: string) => boolean };
  };
  const allows =
    docWithPolicy.permissionsPolicy?.allowsFeature?.('geolocation') ??
    docWithPolicy.featurePolicy?.allowsFeature?.('geolocation');
  return allows === false;
}

type MapTravelMode = 'DRIVING' | 'WALKING';

interface RouteSummaryState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  distanceText: string;
  durationText: string;
  errorMessage?: string;
}

type SearchByTextPromise = ReturnType<typeof google.maps.places.Place.searchByText>;
type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

// Neutral geographic center used only until Places API New resolves the live campus viewport
const INITIAL_VIEWPORT_CENTER: google.maps.LatLngLiteral = {
  lat: 20.5937,
  lng: 78.9629,
};

function notifyQuotaIfNeeded(err: unknown): void {
  if (typeof window !== 'undefined' && isGoogleMapsQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function serializePlaceResult(
  place: google.maps.places.Place,
  isCampusPrimary = false,
): CampusMapPlaceResult | null {
  if (!place.location) return null;
  const loc = place.location.toJSON();
  return {
    placeId: place.id,
    displayName: place.displayName || 'VEMU Campus Location',
    formattedAddress: place.formattedAddress || 'P. Kothakota, Andhra Pradesh',
    location: { lat: loc.lat, lng: loc.lng },
    viewportJson: place.viewport ? place.viewport.toJSON() : undefined,
    isCampusPrimary,
  };
}

interface CampusPlaceMarkerProps {
  place: CampusMapPlaceResult;
  isSelected: boolean;
  onSelect: (placeId: string) => void;
  onClose: () => void;
  onRouteToPlace: (place: CampusMapPlaceResult) => void;
  canRouteFromOrigin: boolean;
}

function CampusPlaceMarker({
  place,
  isSelected,
  onSelect,
  onClose,
  onRouteToPlace,
  canRouteFromOrigin,
}: CampusPlaceMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.displayName}
        onClick={() => onSelect(place.placeId)}
      >
        <Pin
          background={place.isCampusPrimary ? '#059669' : '#0f172a'}
          borderColor={place.isCampusPrimary ? '#064e3b' : '#020617'}
          glyphColor="#ffffff"
          scale={place.isCampusPrimary ? 1.2 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onClose}>
          <div className="p-1 text-slate-900 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              {place.isCampusPrimary ? 'VEMU Campus' : 'Places Result'}
            </p>
            <p className="font-display font-bold text-sm text-slate-900 leading-snug">
              {place.displayName}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">{place.formattedAddress}</p>
            {canRouteFromOrigin && (
              <button
                type="button"
                onClick={() => onRouteToPlace(place)}
                className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <RouteIcon className="w-3.5 h-3.5" />
                <span>Show Route Here</span>
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface RouteRendererProps {
  originLat: number | null;
  originLng: number | null;
  destLat: number | null;
  destLng: number | null;
  travelMode: MapTravelMode;
  onSummaryChange: (summary: RouteSummaryState) => void;
}

function CampusRouteRenderer({
  originLat,
  originLng,
  destLat,
  destLng,
  travelMode,
  onSummaryChange,
}: RouteRendererProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const onSummaryRef = useRef(onSummaryChange);
  onSummaryRef.current = onSummaryChange;

  useEffect(() => {
    if (
      !routesLib ||
      !map ||
      originLat === null ||
      originLng === null ||
      destLat === null ||
      destLng === null
    ) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      return;
    }

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      onSummaryRef.current({
        status: 'loading',
        distanceText: '—',
        durationText: '—',
      });

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onSummaryRef.current({
            status: 'error',
            distanceText: '—',
            durationText: '—',
            errorMessage: 'No route returned between these points.',
          });
          return;
        }

        const route = routes[0];
        const newPolylines = route.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#059669',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (route.viewport) {
          map.fitBounds(route.viewport);
        }

        onSummaryRef.current({
          status: 'ready',
          distanceText: formatRouteDistanceMeters(route.distanceMeters),
          durationText: formatRouteDurationMillis(route.durationMillis),
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        notifyQuotaIfNeeded(error);
        onSummaryRef.current({
          status: 'error',
          distanceText: '—',
          durationText: '—',
          errorMessage: 'Unable to calculate route right now.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originLat, originLng, destLat, destLng, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface CampusMapWorkspaceProps {
  campusPlace: CampusMapPlaceResult | null;
  places: CampusMapPlaceResult[];
  selectedPlaceId: string | null;
  routeOrigin: { lat: number; lng: number; label: string } | null;
  routeDestination: CampusMapPlaceResult | null;
  travelMode: MapTravelMode;
  onCampusResolved: (place: CampusMapPlaceResult) => void;
  onCampusError: (message: string) => void;
  onSelectPlace: (placeId: string | null) => void;
  onRouteToPlace: (place: CampusMapPlaceResult) => void;
  onRouteSummaryChange: (summary: RouteSummaryState) => void;
}

function CampusMapInner({
  campusPlace,
  places,
  selectedPlaceId,
  routeOrigin,
  routeDestination,
  travelMode,
  onCampusResolved,
  onCampusError,
  onSelectPlace,
  onRouteToPlace,
  onRouteSummaryChange,
}: CampusMapWorkspaceProps) {
  const map = useMap();
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: SearchByTextPromise } | null>(null);
  const onCampusResolvedRef = useRef(onCampusResolved);
  onCampusResolvedRef.current = onCampusResolved;
  const onCampusErrorRef = useRef(onCampusError);
  onCampusErrorRef.current = onCampusError;

  useEffect(() => {
    if (!placesLib || !map) return;

    const requestKey = VEMU_CAMPUS_PRIMARY_QUERY;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: SearchByTextPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      activePromise = placesLib.Place.searchByText({
        textQuery: VEMU_CAMPUS_PRIMARY_QUERY,
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
        maxResultCount: 1,
        language: 'en',
        region: 'IN',
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ places: matchedPlaces }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        const first = matchedPlaces?.[0];
        if (!first) {
          onCampusErrorRef.current('Could not find VEMU Institute of Technology via Places API.');
          return;
        }

        const parsed = serializePlaceResult(first, true);
        if (!parsed) {
          onCampusErrorRef.current('VEMU campus location details did not include coordinates.');
          return;
        }

        if (first.viewport) {
          map.fitBounds(first.viewport);
        } else if (first.location) {
          map.setCenter(parsed.location);
          map.setZoom(16);
        }

        onCampusResolvedRef.current(parsed);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        notifyQuotaIfNeeded(error);
        onCampusErrorRef.current('Google Places could not load VEMU campus details right now.');
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, map]);

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="w-full h-[380px] sm:h-[440px] rounded-xl border border-amber-200 bg-amber-50 flex flex-col items-center justify-center p-6 text-center">
        <AlertTriangle className="w-7 h-7 text-amber-700 mb-2" />
        <p className="font-display font-bold text-sm text-amber-950">
          Google Maps could not initialize
        </p>
        <p className="text-xs text-amber-800 mt-1 max-w-md">
          Verify your Maps JavaScript API key configuration or check the quota notice above.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="google-map-viewport"
      className="relative w-full h-[380px] sm:h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
    >
      <GoogleMap
        className="w-full h-full"
        mapId="DEMO_MAP_ID"
        defaultCenter={INITIAL_VIEWPORT_CENTER}
        defaultZoom={5}
        gestureHandling="cooperative"
        mapTypeControl={true}
        streetViewControl={true}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={() => onSelectPlace(null)}
      >
        {places.map((place) => (
          <CampusPlaceMarker
            key={place.placeId}
            place={place}
            isSelected={selectedPlaceId === place.placeId}
            onSelect={(id) => onSelectPlace(id)}
            onClose={() => onSelectPlace(null)}
            onRouteToPlace={onRouteToPlace}
            canRouteFromOrigin={Boolean(routeOrigin)}
          />
        ))}

        {routeOrigin && (
          <AdvancedMarker
            position={{ lat: routeOrigin.lat, lng: routeOrigin.lng }}
            title={routeOrigin.label}
          >
            <Pin background="#0284c7" borderColor="#0369a1" glyphColor="#ffffff" scale={1.0} />
          </AdvancedMarker>
        )}

        <CampusRouteRenderer
          originLat={routeOrigin ? routeOrigin.lat : null}
          originLng={routeOrigin ? routeOrigin.lng : null}
          destLat={routeDestination ? routeDestination.location.lat : campusPlace?.location.lat ?? null}
          destLng={routeDestination ? routeDestination.location.lng : campusPlace?.location.lng ?? null}
          travelMode={travelMode}
          onSummaryChange={onRouteSummaryChange}
        />
      </GoogleMap>

      {!isLoaded && (
        <div className="absolute inset-0 bg-slate-50/85 backdrop-blur-xs flex items-center justify-center pointer-events-none">
          <div className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 shadow-xs">
            Loading Google Maps for VEMU Campus...
          </div>
        </div>
      )}
    </div>
  );
}

function CampusMapInteractiveContent() {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [campusPlace, setCampusPlace] = useState<CampusMapPlaceResult | null>(null);
  const [searchResults, setSearchResults] = useState<CampusMapPlaceResult[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>('vemu-campus');
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [routeOrigin, setRouteOrigin] = useState<{ lat: number; lng: number; label: string } | null>(
    null,
  );
  const [routeDestination, setRouteDestination] = useState<CampusMapPlaceResult | null>(null);
  const [travelMode, setTravelMode] = useState<MapTravelMode>('DRIVING');
  const [geoPending, setGeoPending] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoBlockedByFrame, setGeoBlockedByFrame] = useState<boolean>(() =>
    isDocumentGeolocationBlockedByPolicy(),
  );
  const [originInput, setOriginInput] = useState('');
  const [originSearching, setOriginSearching] = useState(false);
  const originInputRef = useRef<HTMLInputElement | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummaryState>({
    status: 'idle',
    distanceText: '—',
    durationText: '—',
  });

  const combinedPlaces = campusPlace
    ? [campusPlace, ...searchResults.filter((item) => item.placeId !== campusPlace.placeId)]
    : searchResults;

  const focusPlaceOnMap = useCallback(
    (place: CampusMapPlaceResult) => {
      setSelectedPlaceId(place.placeId);
      if (!map) return;
      if (place.viewportJson) {
        map.fitBounds(place.viewportJson);
      } else {
        map.panTo(place.location);
        map.setZoom(16);
      }
    },
    [map],
  );

  const runPlaceSearch = useCallback(
    async (queryText: string, presetId: string) => {
      const cleaned = queryText.trim();
      if (!cleaned) return;
      if (!placesLib) {
        setStatusMessage('Google Places is still initializing. Please try again in a moment.');
        return;
      }

      setActivePresetId(presetId);
      setIsSearching(true);
      setStatusMessage(null);

      if (presetId === 'vemu-campus' && campusPlace) {
        setSearchResults([]);
        focusPlaceOnMap(campusPlace);
        setIsSearching(false);
        return;
      }

      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: cleaned,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
          maxResultCount: 8,
          language: 'en',
          region: 'IN',
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
          ...(campusPlace ? { locationBias: campusPlace.location } : {}),
        };
        const { places } = await placesLib.Place.searchByText(request);
        const mapped = (places ?? [])
          .map((p) => serializePlaceResult(p, false))
          .filter((item): item is CampusMapPlaceResult => Boolean(item));

        if (mapped.length === 0) {
          setSearchResults([]);
          setStatusMessage(`No matching locations found for "${cleaned}".`);
          return;
        }

        setSearchResults(mapped);
        focusPlaceOnMap(mapped[0]);
      } catch (error: unknown) {
        notifyQuotaIfNeeded(error);
        setStatusMessage('Unable to fetch Places results right now.');
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib, campusPlace, focusPlaceOnMap],
  );

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim() || isSearching) return;
    void runPlaceSearch(searchInput, 'custom');
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Browser location is not supported on this device. Enter a starting place below.');
      return;
    }
    setGeoPending(true);
    setGeoError(null);

    const onSuccess = (pos: GeolocationPosition) => {
      setGeoPending(false);
      setOriginInput('');
      setRouteOrigin({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        label: 'Your Current Location',
      });
      if (!routeDestination && campusPlace) {
        setRouteDestination(campusPlace);
      }
    };

    const onFinalError = (err: GeolocationPositionError) => {
      setGeoPending(false);
      if (isGeolocationPolicyBlocked(err)) {
        setGeoBlockedByFrame(true);
        setGeoError(null);
        originInputRef.current?.focus();
        return;
      }
      setGeoError(describeGeolocationError(err));
      originInputRef.current?.focus();
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        // Retry once with standard network/Wi-Fi accuracy when high-accuracy GPS times out or is unavailable
        if (err.code === 2 || err.code === 3) {
          navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
            enableHighAccuracy: false,
            timeout: 10_000,
            maximumAge: 300_000,
          });
          return;
        }
        onFinalError(err);
      },
      { enableHighAccuracy: true, timeout: 8_000, maximumAge: 60_000 },
    );
  };

  const lookupOriginPlace = async (rawQuery: string) => {
    const cleaned = rawQuery.trim();
    if (!cleaned || originSearching) return;
    if (!placesLib) {
      setGeoError('Google Places is still initializing. Please try again in a moment.');
      return;
    }

    setOriginSearching(true);
    setGeoError(null);
    try {
      const { places } = await placesLib.Place.searchByText({
        textQuery: cleaned,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        maxResultCount: 1,
        language: 'en',
        region: 'IN',
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        ...(campusPlace ? { locationBias: campusPlace.location } : {}),
      });
      const first = places?.[0];
      if (!first?.location) {
        setGeoError(`Could not find "${cleaned}". Try a nearby town, landmark, or area name.`);
        return;
      }
      const loc = first.location.toJSON();
      setRouteOrigin({
        lat: loc.lat,
        lng: loc.lng,
        label: first.displayName || cleaned,
      });
      if (!routeDestination && campusPlace) {
        setRouteDestination(campusPlace);
      }
    } catch (error: unknown) {
      notifyQuotaIfNeeded(error);
      setGeoError('Unable to look up that starting place right now.');
    } finally {
      setOriginSearching(false);
    }
  };

  const handleOriginSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await lookupOriginPlace(originInput);
  };

  const handleClearRoute = () => {
    setRouteOrigin(null);
    setRouteDestination(null);
    setOriginInput('');
    setGeoError(null);
    setRouteSummary({ status: 'idle', distanceText: '—', durationText: '—' });
    if (campusPlace) {
      focusPlaceOnMap(campusPlace);
    }
  };

  const handleRouteToPlace = (place: CampusMapPlaceResult) => {
    setRouteDestination(place);
    if (!routeOrigin) {
      if (geoBlockedByFrame) {
        originInputRef.current?.focus();
      } else {
        handleUseCurrentLocation();
      }
    }
  };

  const activeRouteTarget = routeDestination ?? campusPlace;

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
        {/* Search + Quick Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="campus-google-map-search" className="sr-only">
              Search places near VEMU Institute of Technology
            </label>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="campus-google-map-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search ATMs, pharmacies, print shops, or landmarks near VEMU..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !searchInput.trim()}
              data-testid="google-map-search-btn"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{isSearching ? 'Searching...' : 'Search Places'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {CAMPUS_GOOGLE_MAPS_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isSearching}
                  onClick={() => void runPlaceSearch(preset.textQuery, preset.id)}
                  data-testid={`map-preset-${preset.id}`}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 hover:bg-emerald-50 border-slate-200 text-slate-700 hover:border-emerald-300'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live 2D Google Map */}
        <CampusMapInner
          campusPlace={campusPlace}
          places={combinedPlaces}
          selectedPlaceId={selectedPlaceId}
          routeOrigin={routeOrigin}
          routeDestination={routeDestination}
          travelMode={travelMode}
          onCampusResolved={(place) => {
            setCampusPlace(place);
            setSelectedPlaceId((prev) => prev ?? place.placeId);
          }}
          onCampusError={(msg) => setStatusMessage(msg)}
          onSelectPlace={setSelectedPlaceId}
          onRouteToPlace={handleRouteToPlace}
          onRouteSummaryChange={setRouteSummary}
        />

        {statusMessage && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
            {statusMessage}
          </p>
        )}
      </div>

      {/* Right Column: Campus Place Card, Results List, & Opt-in Directions */}
      <div className="lg:col-span-4 flex flex-col gap-4 min-w-0">
        {/* VEMU Campus Primary Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <MapPin className="w-3.5 h-3.5" />
              <span>Campus Location</span>
            </span>
            {campusPlace && (
              <button
                type="button"
                onClick={() => focusPlaceOnMap(campusPlace)}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                Center Map
              </button>
            )}
          </div>
          {campusPlace ? (
            <>
              <p className="font-display font-bold text-base text-slate-900 leading-snug">
                {campusPlace.displayName}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">{campusPlace.formattedAddress}</p>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Resolving live campus address via Google Places...
            </p>
          )}
        </div>

        {/* Opt-In Directions Panel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Navigation className="w-3.5 h-3.5 text-emerald-600" />
              <span>Campus Directions</span>
            </span>
            {routeOrigin && (
              <button
                type="button"
                onClick={handleClearRoute}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {geoBlockedByFrame
              ? 'Enter a starting place to preview travel time to '
              : 'Use your location or enter a starting place to preview travel time to '}
            <span className="font-semibold text-slate-900">
              {activeRouteTarget?.displayName ?? 'VEMU Campus'}
            </span>
            .
          </p>

          {!geoBlockedByFrame && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={geoPending || !campusPlace}
                data-testid="map-use-my-location-btn"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>
                  {geoPending
                    ? 'Locating...'
                    : routeOrigin?.label === 'Your Current Location'
                      ? 'Refresh Location'
                      : 'Use My Location'}
                </span>
              </button>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                {(['DRIVING', 'WALKING'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTravelMode(mode)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      travelMode === mode
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'DRIVING' ? 'Drive' : 'Walk'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {geoError && (
            <p
              role="alert"
              data-testid="map-geo-error"
              className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"
            >
              {geoError}
            </p>
          )}

          <form onSubmit={(e) => void handleOriginSearchSubmit(e)} className="flex items-center gap-2">
            <label htmlFor="campus-map-origin-input" className="sr-only">
              Enter a starting place
            </label>
            <input
              ref={originInputRef}
              id="campus-map-origin-input"
              type="text"
              value={originInput}
              onChange={(e) => setOriginInput(e.target.value)}
              placeholder={
                geoBlockedByFrame
                  ? 'Enter starting place (e.g. Chittoor)'
                  : 'Or enter starting place (e.g. Chittoor)'
              }
              disabled={!campusPlace || originSearching}
              data-testid="map-origin-input"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 focus:outline-none text-xs text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!campusPlace || originSearching || !originInput.trim()}
              data-testid="map-origin-submit-btn"
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                geoBlockedByFrame
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'border border-slate-300 bg-white hover:border-emerald-600 hover:text-emerald-700 text-slate-800'
              }`}
            >
              {originSearching ? 'Finding...' : 'Route'}
            </button>
          </form>

          {geoBlockedByFrame && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_ORIGIN_QUERIES.map((town) => (
                  <button
                    key={town}
                    type="button"
                    disabled={!campusPlace || originSearching}
                    onClick={() => {
                      setOriginInput(town);
                      void lookupOriginPlace(town);
                    }}
                    data-testid={`map-quick-origin-${town.toLowerCase()}`}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-[11px] font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {town}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                {(['DRIVING', 'WALKING'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTravelMode(mode)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      travelMode === mode
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'DRIVING' ? 'Drive' : 'Walk'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {routeOrigin && (
            <p
              data-testid="map-route-origin-label"
              className="text-[11px] text-slate-600 truncate"
            >
              From: <span className="font-semibold text-slate-900">{routeOrigin.label}</span>
            </p>
          )}

          {geoBlockedByFrame && (
            <div
              data-testid="map-embedded-gps-note"
              className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600 space-y-1.5"
            >
              <p>Live GPS is disabled by the embedded preview frame. For GPS navigation:</p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/?autostart=1#campus-google-map"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="map-open-new-tab-link"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Open in new tab</span>
                </a>
                <a
                  href={buildGoogleMapsDirectionsUrl({
                    destinationName: activeRouteTarget?.displayName ?? VEMU_CAMPUS_PRIMARY_QUERY,
                    destinationPlaceId: activeRouteTarget?.placeId,
                    originName: routeOrigin?.label,
                    travelMode,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="map-open-gmaps-link"
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-950 hover:underline"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Open in Google Maps</span>
                </a>
              </div>
            </div>
          )}

          {routeSummary.status === 'loading' && (
            <p className="text-xs text-slate-600">Calculating route via Google Routes API...</p>
          )}

          {routeSummary.status === 'ready' && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2">
                <p className="text-[11px] text-emerald-700 font-medium">Distance</p>
                <p className="font-display font-bold text-sm text-emerald-950">
                  {routeSummary.distanceText}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2">
                <p className="text-[11px] text-emerald-700 font-medium">Est. Time</p>
                <p className="font-display font-bold text-sm text-emerald-950">
                  {routeSummary.durationText}
                </p>
              </div>
            </div>
          )}

          {routeSummary.status === 'error' && routeSummary.errorMessage && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
              {routeSummary.errorMessage}
            </p>
          )}
        </div>

        {/* Search Results List */}
        {searchResults.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 max-h-[260px] overflow-y-auto">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800">
                Nearby Places ({searchResults.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchResults([]);
                  setActivePresetId('vemu-campus');
                  if (campusPlace) focusPlaceOnMap(campusPlace);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Reset
              </button>
            </div>
            <div className="space-y-2">
              {searchResults.map((place) => {
                const selected = selectedPlaceId === place.placeId;
                return (
                  <button
                    key={place.placeId}
                    type="button"
                    onClick={() => {
                      focusPlaceOnMap(place);
                      if (routeOrigin) setRouteDestination(place);
                    }}
                    className={`w-full text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'border-emerald-500 bg-emerald-50/70'
                        : 'border-slate-200 bg-slate-50 hover:border-emerald-300'
                    }`}
                  >
                    <p className="font-display font-semibold text-xs text-slate-900 truncate">
                      {place.displayName}
                    </p>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                      {place.formattedAddress}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function CampusGoogleMapSection() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

  return (
    <section
      id="campus-google-map"
      data-testid="campus-google-map-section"
      className="py-14 border-t border-slate-200 scroll-mt-20"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold tracking-wide text-emerald-700">
            Interactive Google Maps · Places &amp; Routes
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            VEMU Campus &amp; Nearby Explorer
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Explore the VEMU Institute of Technology campus on Google Maps, search nearby ATMs,
            pharmacies, bookshops, or restaurants, and preview opt-in directions from your location.
          </p>
        </div>
      </div>

      {!apiKey ? (
        <div
          data-testid="google-map-missing-key-fallback"
          className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
        >
          <p className="font-display font-bold text-base">Google Maps API key not configured</p>
          <p className="text-xs text-amber-800 mt-1">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in AI Studio
            Secrets and reload the preview to activate the interactive VEMU Campus Google Map.
          </p>
        </div>
      ) : (
        <APIProvider
          apiKey={apiKey}
          language="en"
          region="IN"
          libraries={['places', 'routes', 'marker']}
        >
          <CampusMapInteractiveContent />
        </APIProvider>
      )}
    </section>
  );
}
