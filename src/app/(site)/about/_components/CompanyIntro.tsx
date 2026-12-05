import { images } from '@/shared/presentation/data/images';
import Image from 'next/image';
import aboutStyles from '../about.module.css';

export function CompanyIntro() {
  return (
    <section className={`${aboutStyles.aboutMain} container`}>
      <Image
        sizes="(max-width: 767px) 100vw, 50vw"
        className={aboutStyles.aboutPhoto}
        src={images.production}
        alt="Команда в производственной мастерской проверяет септик"
        width={1600}
        height={901}
        loading="eager"
        fetchPriority="high"
      />
      <div className={aboutStyles.aboutCopy}>
        <h2>
          Своё производство.
          <br />
          Личный подход.
        </h2>
        <p>
          Подбираем септик под ваш дом и участок. Учитываем количество
          пользователей, расход воды, грунт и место отвода. Предлагаем модель и
          согласовываем комплектацию, доставку и монтаж.
        </p>
        <p>
          Сначала знакомимся с вашей задачей: сколько человек живёт в доме, как
          используется вода и что известно об участке. Затем предлагаем
          оборудование и согласовываем понятный состав работ.
        </p>
      </div>
    </section>
  );
}
