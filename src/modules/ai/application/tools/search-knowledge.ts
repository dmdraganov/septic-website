import { tool } from 'ai';
import z from 'zod';
import { searchKnowledge } from '../knowledge/search-knowledge';

export const searchKnowledgeTool = tool({
  description: 'Ищет экспертную информацию о предметной области в базе знаний',
  inputSchema: z.object({
    query: z.string().min(1).describe('Текст запросы пользователя'),
  }),
  execute: async ({ query }) => searchKnowledge(query),
});
