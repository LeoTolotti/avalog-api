process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??=
  'postgresql://avalog:avalog@localhost:5432/avalog_test';
