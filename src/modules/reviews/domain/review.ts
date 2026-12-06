export interface Review {
  id: string;
  author: string;
  avatar: string;
  date: string;
  text: string;
  publicationConditions?: string;
  publicationDocumentId?: number;
  productSlug?: string;
  productName?: string;
  status: 'new' | 'accepted' | 'rejected';
}

export type ReviewSubmissionSource =
  { token: string } | { requestId: number; userId: number };
