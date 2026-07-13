const fs = require('fs');
const path = require('path');

const readDotEnv = () => {
  const envPath = path.resolve(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    return {};
  }

  return fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .reduce((values, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        return values;
      }

      const separator = trimmed.indexOf('=');
      if (separator === -1) {
        return values;
      }

      const key = trimmed.slice(0, separator).trim();
      const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '');
      values[key] = value;
      return values;
    }, {});
};

const dotEnv = readDotEnv();
const envValue = key => dotEnv[key] ?? process.env[key] ?? '';

const inlineEnvPlugin = ({types: t}) => ({
  visitor: {
    CallExpression(callPath) {
      const [firstArg] = callPath.node.arguments;
      if (
        callPath.node.callee.type === 'Identifier' &&
        callPath.node.callee.name === 'readRuntimeConfig' &&
        firstArg?.type === 'StringLiteral'
      ) {
        callPath.replaceWith(t.stringLiteral(envValue(firstArg.value)));
      }
    },
    MemberExpression(memberPath) {
      const {node} = memberPath;
      if (
        node.object.type === 'MemberExpression' &&
        node.object.object.type === 'Identifier' &&
        node.object.object.name === 'process' &&
        node.object.property.type === 'Identifier' &&
        node.object.property.name === 'env' &&
        node.property.type === 'Identifier'
      ) {
        memberPath.replaceWith(t.stringLiteral(envValue(node.property.name)));
      }
    },
  },
});

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [inlineEnvPlugin],
};
