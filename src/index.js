import data from './data.js';
import aliases from './aliases.js';
import { createSearch } from './engine.js';

export const { search: searchEmoji, size: emojiCount } = createSearch(data, aliases);
export { createSearch };
