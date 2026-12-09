'use server';

import { integer } from '../../../domain/office-search';
import { officeHref, when } from '../office-ui';
import { runOfficeForm } from '../run-office-form';

export async function saveEquipment(data: FormData) {
  return runOfficeForm(
    data,
    'editEquipment',
    ({ id }, { equipmentId, fromRequestId }) => {
      if (equipmentId) return { message: 'Изменения сохранены.' };
      const requestId =
        typeof fromRequestId === 'string' ? integer(fromRequestId) : undefined;
      return {
        href: requestId
          ? officeHref('/admin/requests/' + requestId, {
              installation: String(id),
              focus: 'outcome',
            }) + '#request-outcome'
          : '/admin/equipment/' + id,
      };
    }
  );
}

export async function linkEquipmentAccount(data: FormData) {
  return runOfficeForm(data, 'linkEquipmentAccount', () => ({
    message: 'Установка доступна в выбранном кабинете.',
  }));
}

export async function setServiceDate(data: FormData) {
  return runOfficeForm(data, 'setService', () => ({
    message: 'Дата обслуживания сохранена.',
  }));
}

export async function clearServiceDate(data: FormData) {
  return runOfficeForm(data, 'clearService', () => ({
    message: 'Дата обслуживания снята.',
  }));
}

export async function resolveServiceContact(data: FormData) {
  return runOfficeForm(
    data,
    'resolveServiceContact',
    ({ manualRetryAt }, { manualAction }) => ({
      message: manualRetryAt
        ? `Попытка записана. Повторный контакт назначен на ${when.format(new Date(manualRetryAt))}, МСК.`
        : manualAction === 'retry'
          ? 'Попытка записана. Задача связи остаётся открытой.'
          : 'Задача связи закрыта.',
    })
  );
}
