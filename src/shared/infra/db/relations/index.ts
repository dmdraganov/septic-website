import { knowledgeRelations } from './knowledge';
import { productsRelations } from './products';
import { reviewsRelations } from './reviews';
import { usersRelations } from './users';

export const relations = {
  ...usersRelations,
  ...productsRelations,
  ...reviewsRelations,
  ...knowledgeRelations,
};
