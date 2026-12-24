// 构建声明文件时只读取本文件，其余类型文件在这里引入
/// <reference path="./shims-vue.d.ts" />

// 第三方不存在d.ts时，用于忽略
// declare module 'lodash'

declare module '*.scss';
