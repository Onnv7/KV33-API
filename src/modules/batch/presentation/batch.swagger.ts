import {
  CreateBatchResponse,
  GetAllBatchesResponse,
  UpdateBatchResponse,
} from './batch.response';
import { HttpStatusCode } from '../../../shared/http/constants/http.constant';

const BATCH = {
  CREATE_BATCH: {
    dataType: CreateBatchResponse,
    summary: 'Create a new batch',
    status: HttpStatusCode.OK,
  },
  GET_ALL_BATCHES: {
    dataType: GetAllBatchesResponse,
    summary: 'Get all batches',
    status: HttpStatusCode.OK,
  },
  DELETE_BATCH: {
    summary: 'Delete a batch by ID',
    status: HttpStatusCode.NO_CONTENT,
  },
  UPDATE_BATCH: {
    dataType: UpdateBatchResponse,
    summary: 'Update a batch by ID',
    status: HttpStatusCode.OK,
  },
};
export const SwaggerSummary = { BATCH };
