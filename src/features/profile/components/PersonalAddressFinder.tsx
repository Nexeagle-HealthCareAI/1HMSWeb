import React, { Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, LocateFixed, Map as MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toPersonalAddressPatch, type PersonalAddressPatch } from '@/features/profile/utils/personalAddress';

// The map library is large, so it loads only when the person opens the map.
const MapLocationPicker = lazy(() => import('@/components/map/MapLocationPicker').then(m => ({ default: m.MapLocationPicker })));

interface Props {
  disabled?: boolean;
  /** Called with the fields the map could fill. The person's own text is replaced only for these. */
  onFill: (patch: Partial<PersonalAddressPatch>) => void;
}

type Notice = 'filled' | 'blocked' | 'unavailable' | 'notFound' | null;

/**
 * "Use my current location" and a map to find the person's own address, so the address fields fill with a click.
 * Only the address text is kept: the pin's position is not saved.
 */
export const PersonalAddressFinder: React.FC<Props> = ({ disabled = false, onFill }) => {
  const { t } = useTranslation();
  const [showMap, setShowMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [filling, setFilling] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);

  const fillFrom = async (lat: number, lng: number) => {
    setPin({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
    setFilling(true);
    setNotice(null);
    // Loaded on use: that file also holds the sign-up screens and the map, which this page does not need until now.
    const { reverseGeocode } = await import('@/features/auth/components/HospitalQuickSetup');
    const found = await reverseGeocode(lat, lng);
    const patch = found ? toPersonalAddressPatch(found) : {};
    setFilling(false);
    if (Object.keys(patch).length === 0) {
      setNotice('notFound');
      return;
    }
    onFill(patch);
    setNotice('filled');
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setNotice('unavailable');
      return;
    }
    setLocating(true);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      pos => { setLocating(false); void fillFrom(pos.coords.latitude, pos.coords.longitude); },
      () => { setLocating(false); setNotice('blocked'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="space-y-3 md:col-span-2" data-testid="personal-address-finder">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={useCurrentLocation} disabled={disabled || locating || filling}>
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          {t('profilePage.personal.address.finder.useLocation')}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" onClick={() => setShowMap(open => !open)} disabled={disabled}>
          <MapIcon className="h-4 w-4" />
          {showMap ? t('profilePage.personal.address.finder.hideMap') : t('profilePage.personal.address.finder.findOnMap')}
        </Button>
      </div>

      {showMap && (
        <Suspense fallback={<div className="h-40 rounded-md border flex items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}>
          <MapLocationPicker
            latitude={pin?.lat}
            longitude={pin?.lng}
            onLocationChange={(lat, lng) => { void fillFrom(lat, lng); }}
            disabled={disabled}
            searchPlaceholder={t('profilePage.personal.address.finder.searchPlaceholder')}
            cooperativeGestures
            hideCoordinateInputs
          />
        </Suspense>
      )}

      {filling && (
        <p className="text-xs text-muted-foreground flex items-center gap-1" role="status">
          <Loader2 className="h-3 w-3 animate-spin" /> {t('profilePage.personal.address.finder.filling')}
        </p>
      )}
      {notice === 'filled' && (
        <p className="text-xs text-green-700 dark:text-green-400" role="status">
          {t('profilePage.personal.address.finder.filled')} {t('profilePage.personal.address.finder.line2Hint')}
        </p>
      )}
      {(notice === 'blocked' || notice === 'unavailable' || notice === 'notFound') && (
        <p className="text-xs text-amber-600" role="alert">{t(`profilePage.personal.address.finder.${notice}`)}</p>
      )}
    </div>
  );
};
