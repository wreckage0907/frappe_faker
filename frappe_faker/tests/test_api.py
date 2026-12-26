from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase

from frappe_faker.api.generate import enqueue_generation, generate_sync, rollback_batch
from frappe_faker.api.history import add_run, clear_runs
from frappe_faker.www.faker import get_context_for_dev


class TestGenerationAPI(IntegrationTestCase):
	def test_mutations_require_authenticated_post(self):
		for method in (enqueue_generation, generate_sync, rollback_batch, add_run, clear_runs):
			with self.subTest(method=method.__name__):
				self.assertNotIn(method, frappe.guest_methods)
				self.assertEqual(set(frappe.allowed_http_methods_for_whitelisted_func[method]), {"POST"})

	def test_dev_boot_is_disabled_outside_developer_mode(self):
		self.assertEqual(set(frappe.allowed_http_methods_for_whitelisted_func[get_context_for_dev]), {"POST"})
		with patch.dict(frappe.conf, developer_mode=False):
			self.assertRaises(frappe.ValidationError, get_context_for_dev)
