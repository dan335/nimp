module.exports = {
  testEnvironment: 'node',
  testTimeout: 60000,  // starting MongoDB can be slow
  transform: {
    '\\.[jt]sx?$': ['babel-jest', {
      presets: [
        ['@babel/preset-env', { targets: { node: 'current' } }],
        '@babel/preset-react',
      ],
    }],
  },
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(png|jpg|jpeg|gif|svg)$': '<rootDir>/__tests__/helpers/fileMock.js',
  },
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/helpers/'],
  fakeTimers: { enableGlobally: false },
};
