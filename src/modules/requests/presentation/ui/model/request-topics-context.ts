'use client';

import { createContext } from 'react';
import type { RequestTopic } from '../../../infra/models/request-topic';

export const RequestTopicsContext = createContext<RequestTopic[] | null>(null);
