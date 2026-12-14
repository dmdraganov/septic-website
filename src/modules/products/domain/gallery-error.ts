import { OfficeError } from '@/shared/domain/office-operation';

export class ProductGalleryFullError extends OfficeError {
  constructor() {
    super('В галерее может быть до 24 фотографий.');
  }
}
