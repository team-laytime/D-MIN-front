import test from 'node:test'
import assert from 'node:assert/strict'
import { classNames, scopeMarkup } from '../../styles/classNames.js'

test('CSS Modules preserve tour hooks and attach every composed feature scope once', () => {
  const modules = [{ 'pg-body': '_gantt_pg-body' }, { 'pg-body': '_comparison_pg-body' }]
  assert.equal(classNames(modules, 'panel-body pg-body on'), 'panel-body pg-body on _gantt_pg-body _comparison_pg-body')
  assert.equal(classNames([modules[0], modules[0]], 'pg-body pg-body'), 'pg-body _gantt_pg-body')
})
test('empty and unknown classes retain their original behavior', () => {
  assert.equal(classNames([{}], undefined), undefined)
  assert.equal(classNames([{}], ''), '')
  assert.equal(classNames([{}], 'on unknown constructor'), 'on unknown constructor')
})
test('Leaflet raw HTML gets module names while text, attributes and DOM hooks stay intact', () => {
  const html = '<div class="home-map-vessel coming"><span data-ship="TEST" class=\'home-map-vessel-label\'>측정 선박</span></div>'
  assert.equal(scopeMarkup([{ 'home-map-vessel': '_ship', 'home-map-vessel-label': '_label' }], html), '<div class="home-map-vessel coming _ship"><span data-ship="TEST" class=\'home-map-vessel-label _label\'>측정 선박</span></div>')
})
