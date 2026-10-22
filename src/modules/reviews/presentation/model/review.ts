export interface Review {
  id: string;
  author: string;
  avatar: string;
  date: string;
  text: string;
  productSlug?: string;
  status: 'new' | 'accepted' | 'rejected';
}
