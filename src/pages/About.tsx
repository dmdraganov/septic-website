import Image from 'next/image';
import { images } from '../modules/site/data/site';
import { ContactDetails } from '../modules/site/components/Contacts';
import { PageTitle } from '../modules/site/components/PageTitle';
import { FinalCta } from '../modules/site/components/Sections';

export function About() {
  return (
    <>
      <PageTitle
        title="О компании"
        intro="Производим, устанавливаем и обслуживаем септики для загородных домов в Москве и Московской области."
      />
      <section className="about-main container">
        <Image
          sizes="(max-width: 767px) 100vw, 50vw"
          className="about-photo"
          src={images.production}
          alt="Команда в производственной мастерской проверяет септик"
          width={1600}
          height={901}
          loading="eager"
          fetchPriority="high"
        />
        <div className="about-copy">
          <h2>
            Своё производство.
            <br />
            Личный подход.
          </h2>
          <p>
            Подбираем септик под ваш дом и участок. Учитываем количество
            пользователей, расход воды, грунт и место отвода. Предлагаем модель
            и согласовываем комплектацию, доставку и монтаж.
          </p>
          <p>
            Сначала знакомимся с вашей задачей: сколько человек живёт в доме,
            как используется вода и что известно об участке. Затем предлагаем
            оборудование и согласовываем понятный состав работ.
          </p>
        </div>
      </section>
      <section className="section white-section">
        <div className="about-principles container">
          <div>
            <h2>
              От корпуса
              <br />
              до подключения
            </h2>
            <p className="section-intro">Одна команда на всех этапах.</p>
          </div>
          <div className="principles-list">
            <article>
              <span>01</span>
              <div>
                <h3>Изготавливаем оборудование</h3>
                <p>
                  Собираем корпус, устанавливаем внутренние узлы и проверяем
                  соединения перед передачей оборудования.
                </p>
              </div>
            </article>
            <article>
              <span>02</span>
              <div>
                <h3>Согласовываем детали</h3>
                <p>
                  Объясняем комплектацию и отдельно обсуждаем доставку, монтаж и
                  необходимые материалы.
                </p>
              </div>
            </article>
            <article>
              <span>03</span>
              <div>
                <h3>Помогаем после установки</h3>
                <p>
                  Рассказываем об эксплуатации, отвечаем на вопросы и
                  согласовываем обслуживание.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>
      <section className="section about-contacts container">
        <div>
          <h2>Давайте познакомимся</h2>
          <p className="section-intro">
            Расскажите о вашем доме — начнём с решения вашей задачи.
          </p>
        </div>
        <ContactDetails />
      </section>
      <FinalCta />
    </>
  );
}
