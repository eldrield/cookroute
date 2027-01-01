import { describe, expect, it } from 'vitest';
import {
  convertQuantity,
  ingredientCost,
  ingredientCalories,
  recipeCost,
  recipeCalories,
  scaleRecipe,
} from '../../shared/recipeMath.js';

describe('Conversion d’unités', () => {
  it('convertit dans une même famille', () => {
    expect(convertQuantity(1.5, 'kg', 'g')).toBe(1500);
    expect(convertQuantity(250, 'ml', 'l')).toBe(0.25);
    expect(convertQuantity(2, 'cuillère à soupe', 'ml')).toBe(30);
    expect(convertQuantity(1, 'tasse', 'ml')).toBe(250);
  });

  it('reconnaît les écritures courantes', () => {
    expect(convertQuantity(1, 'Litre', 'ml')).toBe(1000);
    expect(convertQuantity(3, 'c. à thé', 'ml')).toBe(15);
    expect(convertQuantity(2, 'unité', 'pièce')).toBe(2);
  });

  it('refuse les conversions sans sens', () => {
    expect(convertQuantity(100, 'g', 'pièce')).toBeNull();
    expect(convertQuantity(100, 'g', 'ml')).toBeNull();
    expect(convertQuantity(1, 'gousse', 'g')).toBeNull();
  });
});

describe('Coût et calories des recettes', () => {
  it('calcule le coût au prorata, même avec des unités différentes', () => {
    // 500 g d'un paquet de 1 kg à 10 $
    expect(ingredientCost({ quantity: 500, unit: 'g', packagePrice: 10, packageQuantity: 1, packageUnit: 'kg' })).toBe(5);
  });

  it('reprend le prix et les calories du catalogue quand la recette n’en a pas', () => {
    const ri = {
      quantity: 200,
      unit: 'g',
      packagePrice: null,
      ingredient: { basePrice: '4.00', baseQuantity: '1', baseUnit: 'kg', calories: 150, caloriesQuantity: '100', caloriesUnit: 'g' },
    };
    expect(ingredientCost(ri)).toBeCloseTo(0.8);
    expect(ingredientCalories(ri)).toBe(300);
  });

  it('privilégie le prix saisi sur la recette', () => {
    const ri = { quantity: 1, unit: 'pièce', packagePrice: 3, packageQuantity: 6, packageUnit: 'pièce', ingredient: { basePrice: 99, baseQuantity: 1, baseUnit: 'pièce' } };
    expect(ingredientCost(ri)).toBe(0.5);
  });

  it('ignore les ingrédients sans prix ou aux unités incompatibles', () => {
    const recipe = {
      ingredients: [
        { quantity: 100, unit: 'g', packagePrice: 2, packageQuantity: 200, packageUnit: 'g', calories: 50, caloriesQuantity: 100, caloriesUnit: 'g' },
        { quantity: 2, unit: 'pièce', packagePrice: 5, packageQuantity: 500, packageUnit: 'g' },
        { quantity: 1, unit: 'pièce' },
      ],
    };
    expect(recipeCost(recipe)).toBe(1);
    expect(recipeCalories(recipe)).toBe(50);
  });
});

describe('Portions', () => {
  it('met les quantités et le coût à l’échelle', () => {
    const recipe = {
      servings: 4,
      ingredients: [{ quantity: 400, unit: 'g', packagePrice: 8, packageQuantity: 1, packageUnit: 'kg' }],
    };
    const six = scaleRecipe(recipe, 6);
    expect(six.ingredients[0].quantity).toBe(600);
    expect(recipeCost(six)).toBeCloseTo(4.8);
    expect(scaleRecipe(recipe, 4)).toBe(recipe);
    expect(scaleRecipe(recipe, null)).toBe(recipe);
  });
});
