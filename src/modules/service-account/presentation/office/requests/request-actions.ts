'use server';

import { runOfficeForm } from '../run-office-form';

export async function createManualRequest(data: FormData) {
  return runOfficeForm(data, 'manualRequest', ({ id }) => ({
    href: '/admin/requests/' + id,
  }));
}

export async function changeRequestObject(data: FormData) {
  return runOfficeForm(data, 'changeObject');
}

export async function assignRequest(data: FormData) {
  return runOfficeForm(data, 'assign');
}

export async function recordContact(data: FormData) {
  return runOfficeForm(data, 'contact');
}

export async function addRequestNote(data: FormData) {
  return runOfficeForm(data, 'note');
}

export async function linkRequestAccount(data: FormData) {
  return runOfficeForm(data, 'linkAccount', () => ({
    message: 'Заявка доступна в кабинете клиента.',
  }));
}

export async function unlinkRequestAccount(data: FormData) {
  return runOfficeForm(data, 'unlink');
}

export async function linkDuplicateRequest(data: FormData) {
  return runOfficeForm(data, 'duplicate');
}

export async function unlinkDuplicateRequest(data: FormData) {
  return runOfficeForm(data, 'unlinkDuplicate');
}

export async function linkRequestEquipment(data: FormData) {
  return runOfficeForm(data, 'linkEquipment');
}

export async function finishRequest(data: FormData) {
  return runOfficeForm(data, 'finish');
}

export async function closeRequest(data: FormData) {
  return runOfficeForm(data, 'close');
}

export async function correctRequestOutcome(data: FormData) {
  return runOfficeForm(data, 'correct');
}

export async function reopenRequest(data: FormData) {
  return runOfficeForm(data, 'reopen');
}

export async function saveRequestEstimate(data: FormData) {
  return runOfficeForm(data, 'estimate');
}
