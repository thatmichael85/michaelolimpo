import { useState } from 'react';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Card } from '../../../design-system/primitives/Card';
import { Badge } from '../../../design-system/primitives/Badge';
import { Button } from '../../../design-system/primitives/Button';
import { Text } from '../../../design-system/primitives/Text';
import type { Child } from '../api';
import {
  downloadAll,
  hasFolderSave,
  resolveMediaUrl,
  retryFailed,
  type DownloadProgress,
  type FailedDownloadItem,
  type RetryTarget,
} from '../download';

interface Props {
  token: string;
  child: Child;
  count: string;
}

const INLINE_FAILED_LIMIT = 5;
const isHttpUrl = (url: string) => /^https?:\/\//i.test(url);

function FailedItemsList({ items }: { items: FailedDownloadItem[] }) {
  const list = (
    <ul className="cf-failed-list" aria-label="Failed photos">
      {items.map((it, idx) => {
        const photoHref = resolveMediaUrl(it.url);
        const thumbHref = it.thumb ? resolveMediaUrl(it.thumb) : '';
        return (
          <li key={`${it.fname}-${idx}`} className="cf-failed-item">
            <span className="cf-failed-name">{it.fname}</span>
            <span className="cf-failed-err">— {it.error}</span>
            {isHttpUrl(photoHref) && (
              <a
                href={photoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cf-failed-link"
              >
                Open photo ↗
              </a>
            )}
            {thumbHref && thumbHref !== photoHref && isHttpUrl(thumbHref) && (
              <a
                href={thumbHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cf-failed-link"
              >
                Thumbnail ↗
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );

  if (items.length <= INLINE_FAILED_LIMIT) return list;

  return (
    <details className="cf-failed-details">
      <summary className="cf-failed-summary">Show {items.length} failed photos</summary>
      {list}
    </details>
  );
}

export function DownloadPanel({ token, child, count }: Props) {
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [status, setStatus] = useState('');
  const [range, setRange] = useState<string | undefined>();
  const [retry, setRetry] = useState<RetryTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const folder = hasFolderSave();

  async function start() {
    setBusy(true);
    try {
      const res = await downloadAll({
        token,
        child,
        onProgress: (p) => {
          setRetry(null);
          setProgress(p);
          setStatus(p.status);
          if (p.range) setRange(p.range);
        },
      });
      if (res) {
        setStatus(res.status);
        setRetry(res.retry);
      }
    } catch (e) {
      setStatus('Error: ' + (e as Error).message);
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  async function retryNow() {
    if (!retry) return;
    const previousStatus = status;
    setBusy(true);
    try {
      const res = await retryFailed({
        target: retry,
        onProgress: (p) => {
          setProgress(p);
          setStatus(p.status);
        },
      });
      if (res) {
        setStatus(res.status);
        setRetry(res.retry);
      } else {
        setStatus(previousStatus);
      }
    } catch (e) {
      setStatus('Error: ' + (e as Error).message);
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  return (
    <Card className="cf-panel">
      <div className="cf-panel-body">
        <div className="cf-row">
          <Button className="cf-dl" onClick={() => void start()} disabled={busy}>
            Download all photos…
          </Button>
          <Badge>{count}</Badge>
          {range && <Badge>{range}</Badge>}
        </div>
        {progress && (
          <ProgressBar
            label="Download progress"
            isLabelHidden
            isIndeterminate={progress.value == null}
            value={progress.value ?? 0}
            max={progress.max}
          />
        )}
        <div className="cf-status-row" data-empty={!status && !retry ? 'true' : undefined}>
          <Text variant="secondary" className="cf-status" aria-live="polite">
            {status}
          </Text>
          {retry && (
            <Button
              variant="secondary"
              size="sm"
              className="cf-retry"
              onClick={() => void retryNow()}
              disabled={busy}
            >
              Retry these failed ones
            </Button>
          )}
        </div>
        {retry && !busy && <FailedItemsList items={retry.failed} />}
        <Text variant="secondary" className="cf-note">
          <strong>For the best experience, use a desktop computer.</strong>{' '}
          {folder
            ? 'Photos save into a folder you choose. Failed photos can be retried right away, or click Download all photos… and pick the same folder later to skip what you already have and resume.'
            : "Your browser can't save to a folder directly, so photos download as one ZIP per month. (Use Chrome or Edge to save to a folder and resume if interrupted.)"}
        </Text>
      </div>
    </Card>
  );
}
