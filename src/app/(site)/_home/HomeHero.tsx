'use client';

import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { images } from '@/shared/presentation/data/images';
import { Factory, Headset, MapPin } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export function HomeHero() {
  return (
    <section className="hero container" aria-labelledby="hero-title">
      <div className="hero-grid">
        <div className="hero-content">
          <h1 id="hero-title">
            Септики для
            <br className="desktop-break" /> загородного
            <br className="desktop-break" /> дома
          </h1>
          <p className="intro">
            Производство, монтаж и обслуживание в Москве и Московской области
          </p>
          <div className="hero-actions">
            <RequestButton arrow={false} />
            <Link className="button secondary" href="/#products">
              Смотреть модели
            </Link>
          </div>
        </div>
        <div className="hero-photo">
          <Image
            sizes="(max-width: 767px) 100vw, 50vw"
            src={images.installation}
            alt="Монтаж септика на участке загородного дома"
            loading="eager"
            fetchPriority="high"
            width={1920}
            height={1081}
          />
        </div>
      </div>
      <div className="benefits">
        <div className="benefit">
          <Factory aria-hidden="true" />
          <div>
            <p className="benefit-title">Производим</p>
            <p>Собственное оборудование для загородных домов.</p>
          </div>
        </div>
        <div className="benefit">
          <MapPin aria-hidden="true" />
          <div>
            <p className="benefit-title">Подбираем под участок</p>
            <p>Учитываем грунт, уровень воды и потребности семьи.</p>
          </div>
        </div>
        <div className="benefit">
          <Headset aria-hidden="true" />
          <div>
            <p className="benefit-title">Остаёмся на связи</p>
            <p>Помогаем с эксплуатацией и обслуживанием.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
