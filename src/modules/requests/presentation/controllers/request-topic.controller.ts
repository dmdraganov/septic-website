import { getAllRequestTopics } from '../../application/get-all-topics';

class RequestTopicController {
  async getAll() {
    return getAllRequestTopics();
  }
}

export const requestTopicController = new RequestTopicController();
