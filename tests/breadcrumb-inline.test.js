'use strict';
const assert = require('node:assert/strict');
const hooks = require('../index.js').__lightBudgetTestHooks;
const url='https://fixture.example/service/guide/';
for(const [markup, expected] of [
  ['<ul itemscope itemtype="https://schema.org/BreadcrumbList"><li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">TOP</li></ul>','microdata'],
  ['<ol vocab="https://schema.org/" typeof="BreadcrumbList"></ol>','rdfa'],
  ['<div prefix="s: http://schema.org/"><ol typeof="s:BreadcrumbList"></ol></div>','rdfa'],
  ['<ol typeof="https://schema.org/BreadcrumbList"></ol>','rdfa'],
  ['<div class="breadcrumb">BreadcrumbList</div>',null],
  ['<ol itemtype="https://schema.org/BreadcrumbList"></ol>',null],
  ['<ol itemscope itemtype="https://other.example/BreadcrumbList"></ol>',null],
  ['<template><ol itemscope itemtype="https://schema.org/BreadcrumbList"></ol></template>',null]
]){
 const page=hooks.parseSubpageJsonLdLightHtml(url,url,200,'<html><head><title>Guide</title></head><body><h1>Guide</h1>'+markup+'</body></html>','shop_facility');
 const compact=hooks.compactSubpageJsonLdObservation_(page);
 const signal=hooks.buildSubpageSignalsV1FromSubpageObservation_({observations:[compact]}).pages[0];
 assert.equal(signal.inlineBreadcrumbFormat,expected,markup);
 assert.equal(signal.hasJsonLd,false);
 assert.equal(signal.hasBreadcrumbList,false);
}
console.log('inline breadcrumb extraction, compaction and transport passed');
