import { documentsRelations } from './documents';
import { knowledgeRelations } from './knowledge';
import { productsRelations } from './products';
import { requestsRelations } from './requests';
import { reviewsRelations } from './reviews';
import { usersRelations } from './users';

export const relations = {
  ...usersRelations,
  ...productsRelations,
  ...reviewsRelations,
  ...knowledgeRelations,
  ...requestsRelations,
  ...documentsRelations,
};
