'use client';

import { useAssistantChat } from '@/modules/ai/presentation/assistant-chat';
import type { Product } from '@/modules/products/infra/models/product';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { MessageCircle } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';

export function ProductsSectionContent({ products }: { products: Product[] }) {
  const { openAssistantChat } = useAssistantChat();
  return (
    <section
      className="section products-section"
      id="products"
      aria-labelledby="products-title"
    >
      <div className="container">
        <h2 id="products-title">Септик под ваш ритм жизни</h2>
        <p className="section-intro">
          Подбор зависит от числа пользователей, грунта и уровня воды на
          участке.
        </p>
        {products.length ? (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-catalog">
            <h3>Подбор оборудования</h3>
            <p>Поможем найти решение для вашего участка.</p>
            <RequestButton arrow={false} />
          </div>
        )}
        <p className="catalog-help">
          Не знаете, какая модель подойдёт?{' '}
          <button
            className="text-button"
            onClick={(event) =>
              openAssistantChat(undefined, event.currentTarget)
            }
          >
            <MessageCircle size={20} aria-hidden="true" />
            Спросить ИИ-консультанта
          </button>
        </p>
      </div>
    </section>
  );
}
