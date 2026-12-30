import {useEffect, useState} from 'react';
import {readPhoto} from '../gear';

// A gear photo: read with the owner's key, or from this device's copy.
export function GearPhoto({id, name, className}: {id: string; name: string; className: string}) {
  const [source, setSource] = useState<string>();
  useEffect(() => {
    let address: string | undefined;
    let gone = false;
    (async () => {
      try {
        const photo = await readPhoto(id);
        if (!photo || gone) return;
        address = URL.createObjectURL(photo);
        setSource(address);
      } catch {
        // Offline and not kept yet: the frame stays empty.
      }
    })();
    return () => {
      gone = true;
      if (address) URL.revokeObjectURL(address);
    };
  }, [id]);
  return source ? <img className={className} src={source} alt={name} /> : <span className={className} />;
}
