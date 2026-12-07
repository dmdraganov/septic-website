import { eq } from 'drizzle-orm';
import type z from 'zod';
import { db } from '@/shared/infra/db/db';
import { reminderPreferencesTable, usersTable } from '@/shared/infra/db/schema';
import type { reminderPreferencesSchema } from '../domain/service-account';
import { reenableReminderChannels } from '../infra/reminder-queue';

export async function updateReminderPreferences(
  userId: number,
  preferences: z.infer<typeof reminderPreferencesSchema>
) {
  await db.transaction(async (tx) => {
    await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .for('no key update');
    await tx
      .insert(reminderPreferencesTable)
      .values({ userId, ...preferences })
      .onConflictDoUpdate({
        target: reminderPreferencesTable.userId,
        set: preferences,
      });
    await reenableReminderChannels(
      tx,
      userId,
      (['account', 'email'] as const).filter((channel) => preferences[channel])
    );
  });
}
