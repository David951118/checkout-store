import { Icon, type IconName } from '../components/Icon'
import { imageSrcSet, imageUrl } from '../utils/image'

const HERO_PHOTO = 'https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2'

const PERKS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield', title: 'Secure payment', text: 'Your card is tokenized, never stored' },
  { icon: 'bolt', title: 'Live stock', text: 'Units updated with every order' },
  { icon: 'truck', title: 'Home delivery', text: 'Shipped to your door' },
]

/** Opening banner of the store, with what makes buying here safe. */
export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <img
        className="hero__photo"
        src={imageUrl(HERO_PHOTO, 1200)}
        srcSet={imageSrcSet(HERO_PHOTO, [640, 1200, 1800])}
        sizes="100vw"
        alt=""
        width={1200}
        height={900}
        fetchPriority="high"
        decoding="async"
      />
      <div className="hero__content">
        <p className="eyebrow">Gaming gear // season drop</p>
        <h1 id="hero-title">
          Gear up. <span>Jack in.</span>
        </h1>
        <p className="hero__text">
          Keyboards, audio and hardware built for long sessions. Pay with your credit card in
          under a minute.
        </p>
        <a className="button button--primary" href="#catalog">
          Shop the gear
        </a>
      </div>

      <ul className="perks">
        {PERKS.map((perk) => (
          <li key={perk.title}>
            <Icon name={perk.icon} size={22} />
            <div>
              <strong>{perk.title}</strong>
              <span>{perk.text}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
