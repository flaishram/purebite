import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractKnownAdditives,
  normalizeAnalysisResult,
  parseOpenFoodFactsPayload,
} from './lib.ts';

test('parseOpenFoodFactsPayload parses valid product and nutriments', () => {
  const parsed = parseOpenFoodFactsPayload({
    status: 1,
    product: {
      product_name: 'Cherry Soda',
      brands: 'FizzCo',
      ingredients_text: 'Carbonated water, sugar, Red 40, sodium benzoate',
      additives_tags: ['en:e129', 'en:e211'],
      allergens_tags: [],
      nutriments: { sugars_100g: 11.5, sodium_100g: 0.02 },
      nova_group: 4,
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.productName, 'Cherry Soda');
  assert.equal(parsed.nutriments.sugars100g, 11.5);
  assert.deepEqual(parsed.additivesTags, ['en:e129', 'en:e211']);
});

test('extractKnownAdditives flags Red 40 and Sodium Benzoate', () => {
  const additives = extractKnownAdditives(['en:e129', 'en:e211', 'en:e999']);
  assert.equal(additives.length, 2);
  assert.equal(additives[0].name, 'Red 40 (Allura Red AC)');
  assert.equal(additives[1].name, 'Sodium Benzoate');
});

test('normalizeAnalysisResult enforces avoid verdict when any health condition is avoid', () => {
  const result = normalizeAnalysisResult(
    {
      itemName: 'Cherry Soda',
      category: 'beverage',
      verdict: 'safe', // intentionally wrong from model to verify safety invariant
      freshness: { status: 'not_applicable', confidence: 0.9, visualCues: [] },
      harmfulSubstances: [],
      healthImpact: [
        {
          condition: 'Diabetes (Type 2)',
          status: 'avoid',
          explanation: 'High added sugar causes rapid blood glucose spike.',
        },
      ],
      summary: 'High sugar beverage.',
    },
    extractKnownAdditives(['en:e129'])
  );

  assert.equal(result.verdict, 'avoid');
  assert.equal(result.harmfulSubstances.length, 1);
  assert.ok(result.medicalDisclaimer.includes('not medical advice'));
});

test('normalizeAnalysisResult forces avoid when food is spoiled', () => {
  const result = normalizeAnalysisResult({
    itemName: 'Strawberries',
    category: 'produce',
    verdict: 'caution',
    freshness: {
      status: 'spoiled',
      confidence: 0.95,
      visualCues: ['Visible white/gray mold spots', 'Mushy dark patches'],
    },
    healthImpact: [],
    summary: 'Spoiled berries.',
  });

  assert.equal(result.verdict, 'avoid');
});
