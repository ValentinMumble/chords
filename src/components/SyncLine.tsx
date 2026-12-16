import {describeSync, setOwnerKey, syncPractice, useSyncStatus} from '../practiceLog';
import styles from './SyncLine.module.css';

function askForKey(): void {
  const key = window.prompt('Paste the owner key to share this log with your other devices');
  if (key?.trim()) setOwnerKey(key);
}

// Whether the practice log reaches the other devices: a light (green when synced,
// red when not), the reason in words, and the key that fixes it.
export function SyncLine() {
  const status = useSyncStatus();
  const {state, busy} = status;
  const needsKey = 'off' === state || 'refused' === state;
  return (
    <div className={styles.sync} data-state={state} data-busy={busy || undefined}>
      <span className={styles.text} role="status">
        <span className={styles.lamp} aria-hidden="true" />
        {describeSync(status)}
      </span>
      {needsKey && (
        <button className={`key ${styles.action}`} onClick={askForKey}>
          {'refused' === state ? 'Enter the key again' : 'Turn on sync'}
        </button>
      )}
      {('offline' === state || 'failed' === state) && (
        <button className={`key ${styles.action}`} disabled={busy} onClick={() => void syncPractice()}>
          Try again
        </button>
      )}
    </div>
  );
}
