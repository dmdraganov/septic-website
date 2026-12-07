'use server';

import { runOfficeForm } from '../run-office-form';

export async function saveEquipment(data: FormData) {
  return runOfficeForm(data, 'editEquipment', ({ id }, { equipmentId }) =>
    equipmentId
      ? { message: 'Изменения сохранены.' }
      : { href: '/admin/equipment/' + id }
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
    (_, { manualAction }) => ({
      message:
        manualAction === 'retry'
          ? 'Попытка записана. Задача связи остаётся открытой.'
          : 'Задача связи закрыта.',
    })
  );
}
