'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ANNOUNCEMENTS } from '@/lib/site';
import { PauseIcon, PlayIcon } from '@/components/ui/icons';
import styles from './header.module.scss';

/**
 * Rotating messages with a pause button (WCAG 2.2.2). Does not rotate at all
 * for people who prefer reduced motion. Not a live region, so it never interrupts a screen reader.
 */
export function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setIndex((i) => (i + 1) % ANNOUNCEMENTS.length);
        setFading(false);
      }, 200);
    }, 4500);
    return () => clearInterval(timer);
  }, [playing]);

  return (
    <div className={styles.announcement}>
      <div className={styles.announcementLinks}>
        <Link href="/help">Help &amp; contact</Link>
        <Link href="/help#delivery">Delivery &amp; returns</Link>
      </div>
      <div className={styles.announcementMessage}>
        <span className={fading ? styles.fading : undefined}>{ANNOUNCEMENTS[index]}</span>
        <button
          type="button"
          className={styles.pause}
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause announcements' : 'Play announcements'}
        >
          {playing ? <PauseIcon size={12} fill="currentColor" /> : <PlayIcon size={12} fill="currentColor" />}
        </button>
      </div>
      <div className={styles.announcementMeta}>
        <span className="care-label" title="All products, customers and orders are invented">
          Demo shop
        </span>
        <span>EN · €</span>
      </div>
    </div>
  );
}
