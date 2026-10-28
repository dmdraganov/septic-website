import { requestTopicRepository } from '../infra/repositories/topic.repo';

export async function getAllRequestTopics() {
  return requestTopicRepository.findAll();
}
