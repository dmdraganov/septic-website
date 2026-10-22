export interface Product {
  slug: string;
  name: string;
  users?: string | null;
  capacity?: string | null;
  drainage?: string | null;
  price?: number | null;
  summary: string;
  description: string;
  peak?: number | null;
  height?: number | null;
  width?: number | null;
  length?: number | null;
  weight?: number | null;
  energy?: string | null;
  pipe?: number | null;
  visible: boolean;
}
