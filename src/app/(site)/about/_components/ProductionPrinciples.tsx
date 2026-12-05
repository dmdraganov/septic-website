import aboutStyles from '../about.module.css';
export function ProductionPrinciples() {
  return (
    <section className="section white-section">
      <div className={`${aboutStyles.aboutPrinciples} container`}>
        <div>
          <h2>От корпуса до подключения</h2>
          <p className="section-intro">Одна команда на всех этапах.</p>
        </div>
        <div className={aboutStyles.principlesList}>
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
  );
}
