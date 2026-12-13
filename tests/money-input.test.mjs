import assert from 'node:assert/strict'
import test from 'node:test'
import { centsToMoneyInput, parseMoneyInput } from '../lib/money-input.ts'

test('parses what admins type into whole cents', () => {
  assert.equal(parseMoneyInput('25'), 2500)
  assert.equal(parseMoneyInput('25.5'), 2550)
  assert.equal(parseMoneyInput('25,50'), 2550)
  assert.equal(parseMoneyInput('$ 9.95'), 995)
  assert.equal(parseMoneyInput('25.'), 2500)
  assert.equal(parseMoneyInput('.5'), 50)
  assert.equal(parseMoneyInput('0.07'), 7)
  assert.equal(parseMoneyInput(''), 0)
})

test('rejects text that is not an amount instead of turning it into zero', () => {
  assert.equal(parseMoneyInput('abc'), null)
  assert.equal(parseMoneyInput('25.999'), null)
  assert.equal(parseMoneyInput('1.2.3'), null)
  assert.equal(parseMoneyInput('-5'), null)
})

test('shows cents as editable text, with an empty box for zero', () => {
  assert.equal(centsToMoneyInput(2500), '25')
  assert.equal(centsToMoneyInput(995), '9.95')
  assert.equal(centsToMoneyInput(2550), '25.50')
  assert.equal(centsToMoneyInput(0), '')
})
