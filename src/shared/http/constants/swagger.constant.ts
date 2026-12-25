export const SwaggerConstant = {
  ACCOUNT_ID: {
    name: 'accountId',
    required: true,
    description: 'Account ID',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },
};

export const SwaggerQuery = {
  PAGING: [
    { name: 'page', required: true, example: 1 },
    { name: 'pageSize', required: true, example: 10 },
  ],
  BATCH_ID: {
    required: true,
    name: 'batchId',
    example: 'b9eeed1c-ae6c-4d65-a074-2fcea345ff0a',
  },
  ACCOUNT_ID_OPTIONAL: {
    name: 'accountId',
    description: 'Account ID',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },
  ACCOUNT_ID: {
    require: true,
    name: 'accountId',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },

  KEY: {
    name: 'key',
    example: 'key-search',
  },
};
