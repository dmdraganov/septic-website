import { searchKnowledgeTool } from './search-knowledge';
import { searchProductTool } from './search-product';

export function createChatTools() {
  let remainingSearches = 6;
  const takeSearchSlot = () => remainingSearches-- > 0;
  return {
    searchKnowledgeTool: searchKnowledgeTool(takeSearchSlot),
    searchProductTool: searchProductTool(takeSearchSlot),
  };
}
