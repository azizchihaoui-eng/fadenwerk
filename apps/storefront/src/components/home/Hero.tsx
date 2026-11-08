import type { Campaign } from '@/lib/site';
import { ButtonLink } from '@/components/ui/Button';
import { ProductVisual } from '@/components/product/ProductVisual';
import styles from './home.module.scss';

/** Campaign visual: garments laid on a woven, dyed ground. Pure SVG/CSS, so it is the LCP element at almost no cost. */
export function CampaignVisual({ campaign }: { campaign: Campaign }) {
  const [a, b] = campaign.looks;
  return (
    <div className={styles.campaignVisual} style={{ ['--tone' as string]: campaign.tone }} aria-hidden="true">
      {a ? <ProductVisual category={a.category} colour={a.colour} className={styles.lookA} /> : null}
      {b ? <ProductVisual category={b.category} colour={b.colour} className={styles.lookB} /> : null}
    </div>
  );
}

export function Hero({ campaign }: { campaign: Campaign }) {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <CampaignVisual campaign={campaign} />
      <div className={styles.heroCopy}>
        <span className="care-label">{campaign.eyebrow}</span>
        <h1 id="hero-title">{campaign.title}</h1>
        <p>{campaign.text}</p>
        <div className={styles.heroCtas}>
          <ButtonLink href={campaign.primary.href} variant="light">
            {campaign.primary.label}
          </ButtonLink>
          <ButtonLink href={campaign.secondary.href} variant="ghostLight">
            {campaign.secondary.label}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
