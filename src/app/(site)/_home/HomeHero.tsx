'use client';

import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { images } from '@/shared/presentation/data/images';
import { Factory, Headset, MapPin } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import heroStyles from './hero.module.css';

export function HomeHero({ catalogHref }: { catalogHref: string }) {
  return (
    <section
      className={`${heroStyles.hero} container`}
      aria-labelledby="hero-title"
    >
      <div className={heroStyles.heroGrid}>
        <div className={heroStyles.heroContent}>
          <h1 id="hero-title">Септики для загородного дома</h1>
          <p className="intro">
            Производство, монтаж и обслуживание в Москве и Московской области
          </p>
          <div className={heroStyles.heroActions}>
            <RequestButton id="home-request-action" arrow={false} />
            <Link className={heroStyles.heroCatalogLink} href={catalogHref}>
              Смотреть модели
            </Link>
          </div>
        </div>
        <div className={heroStyles.heroPhoto}>
          <Image
            sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) calc(50vw - 36px), (max-width: 1264px) calc((100vw - 88px) * 7 / 12), 686px"
            src={images.installation}
            alt="Монтаж септика на участке загородного дома"
            loading="eager"
            fetchPriority="high"
            width={1920}
            height={1081}
          />
        </div>
      </div>
      <div className={heroStyles.benefits}>
        <div className={heroStyles.benefit}>
          <Factory aria-hidden="true" />
          <div>
            <p className={heroStyles.benefitTitle}>Производим</p>
            <p>Собственное оборудование для загородных домов.</p>
          </div>
        </div>
        <div className={heroStyles.benefit}>
          <MapPin aria-hidden="true" />
          <div>
            <p className={heroStyles.benefitTitle}>Подбираем под участок</p>
            <p>Учитываем грунт, уровень воды и потребности семьи.</p>
          </div>
        </div>
        <div className={heroStyles.benefit}>
          <Headset aria-hidden="true" />
          <div>
            <p className={heroStyles.benefitTitle}>Остаёмся на связи</p>
            <p>Помогаем с эксплуатацией и обслуживанием.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
