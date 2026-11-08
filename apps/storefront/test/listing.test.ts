import { describe, expect, it } from 'vitest';
import { listingPath, toggleListValue, updateQuery } from '@/lib/listing';

describe('listingPath', () => {
  it('builds category URLs, with "all" for the whole department', () => {
    expect(listingPath('women', 'shirts')).toBe('/women/shirts');
    expect(listingPath('men')).toBe('/men/all');
    expect(listingPath('men', null)).toBe('/men/all');
  });
});

describe('updateQuery', () => {
  it('adds, changes and removes keys, keeping commas readable', () => {
    expect(updateQuery('size=M', { colour: 'navy,moss' })).toBe('?size=M&colour=navy,moss');
    expect(updateQuery('size=M&sale=true', { sale: null })).toBe('?size=M');
    expect(updateQuery('', { size: null })).toBe('');
  });

  it('sends the shopper back to page 1 when a filter changes', () => {
    expect(updateQuery('size=M&page=3', { colour: 'navy' })).toBe('?size=M&colour=navy');
  });

  it('keeps the page when the page itself changes, and drops page=1', () => {
    expect(updateQuery('size=M', { page: '2' })).toBe('?size=M&page=2');
    expect(updateQuery('size=M&page=2', { page: '1' })).toBe('?size=M');
  });

  it('accepts a plain object of search params', () => {
    expect(updateQuery({ q: 'linen', size: ['M', 'L'] }, { page: '2' })).toBe('?q=linen&size=M,L&page=2');
  });
});

describe('toggleListValue', () => {
  it('adds a value that is missing and removes one that is present', () => {
    expect(toggleListValue(null, 'M')).toBe('M');
    expect(toggleListValue('M', 'L')).toBe('M,L');
    expect(toggleListValue('M,L', 'M')).toBe('L');
  });

  it('returns null once the list is empty, so the key is removed from the URL', () => {
    expect(toggleListValue('M', 'M')).toBeNull();
  });
});
