"""Byggkollen backend integration tests.
Covers: auth, projects, photos, time entries, materials, invoices, trips, dashboard.
"""
import uuid
import requests
from .conftest import API


# ---------- Auth ----------
class TestAuth:
    def test_login_admin_success(self, http):
        r = http.post(f"{API}/auth/login", json={"email": "admin@bygg.se", "password": "admin123"})
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data
        assert data["user"]["role"] == "admin"
        assert data["user"]["email"] == "admin@bygg.se"

    def test_login_employee_success(self, http):
        r = http.post(f"{API}/auth/login", json={"email": "erik@bygg.se", "password": "erik123"})
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "employee"

    def test_login_wrong_password_401(self, http):
        r = http.post(f"{API}/auth/login", json={"email": "admin@bygg.se", "password": "wrong"})
        assert r.status_code == 401

    def test_me_returns_user(self, http, admin_headers):
        r = http.get(f"{API}/auth/me", headers=admin_headers)
        assert r.status_code == 200
        assert r.json()["email"] == "admin@bygg.se"

    def test_me_without_token_401(self, http):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code in (401, 403)

    def test_register_creates_employee(self, http):
        email = f"TEST_reg_{uuid.uuid4().hex[:8]}@bygg.se"
        r = http.post(f"{API}/auth/register", json={
            "name": "TEST Reg User", "email": email, "password": "pass123"
        })
        assert r.status_code == 200
        data = r.json()
        assert data["user"]["role"] == "employee"
        assert data["user"]["email"] == email.lower()
        assert "access_token" in data


# ---------- Projects ----------
class TestProjects:
    _created_ids = []

    def test_create_project_admin(self, http, admin_headers):
        payload = {
            "name": "TEST Villa Solberg",
            "address": "Solvägen 12",
            "client_name": "Familjen Berg",
            "status": "pagaende",
            "start_date": "2026-01-01",
            "end_date": "2026-06-01",
            "description": "Test projekt"
        }
        r = http.post(f"{API}/projects", json=payload, headers=admin_headers)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == payload["name"]
        assert data["status"] == "pagaende"
        assert "id" in data
        assert "_id" not in data
        TestProjects._created_ids.append(data["id"])

    def test_create_project_employee_forbidden(self, http, employee_headers):
        r = http.post(f"{API}/projects", json={"name": "X"}, headers=employee_headers)
        assert r.status_code == 403

    def test_list_projects(self, http, admin_headers):
        r = http.get(f"{API}/projects", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        p0 = data[0]
        assert "cover_photo" in p0
        assert "photo_count" in p0
        assert "_id" not in p0

    def test_get_project_detail_includes_stats(self, http, admin_headers):
        pid = TestProjects._created_ids[0]
        r = http.get(f"{API}/projects/{pid}", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == pid
        assert "total_hours" in data
        assert "material_cost" in data
        assert data["total_hours"] == 0
        assert data["material_cost"] == 0

    def test_update_project(self, http, admin_headers):
        pid = TestProjects._created_ids[0]
        r = http.put(f"{API}/projects/{pid}", json={
            "name": "TEST Villa Solberg UPD", "status": "avslutad"
        }, headers=admin_headers)
        assert r.status_code == 200
        # Verify via GET
        r2 = http.get(f"{API}/projects/{pid}", headers=admin_headers)
        assert r2.json()["status"] == "avslutad"

    def test_get_project_not_found_404(self, http, admin_headers):
        r = http.get(f"{API}/projects/nonexistent-id-xxx", headers=admin_headers)
        assert r.status_code == 404


# ---------- Photos ----------
class TestPhotos:
    def test_photo_crud(self, http, admin_headers):
        # need a project
        pr = http.post(f"{API}/projects", json={"name": "TEST photo proj"}, headers=admin_headers)
        pid = pr.json()["id"]

        tiny_png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
        r = http.post(f"{API}/projects/{pid}/photos",
                      json={"image_base64": tiny_png, "caption": "TEST photo"},
                      headers=admin_headers)
        assert r.status_code == 200
        photo_id = r.json()["id"]

        # list
        r2 = http.get(f"{API}/projects/{pid}/photos", headers=admin_headers)
        assert r2.status_code == 200
        assert len(r2.json()) == 1

        # verify project list shows cover_photo + count
        pl = http.get(f"{API}/projects", headers=admin_headers).json()
        target = next(p for p in pl if p["id"] == pid)
        assert target["photo_count"] == 1
        assert target["cover_photo"] is not None

        # delete
        r3 = http.delete(f"{API}/photos/{photo_id}", headers=admin_headers)
        assert r3.status_code == 200
        r4 = http.get(f"{API}/projects/{pid}/photos", headers=admin_headers)
        assert len(r4.json()) == 0

        # cleanup project
        http.delete(f"{API}/projects/{pid}", headers=admin_headers)

    def test_add_photo_project_not_found(self, http, admin_headers):
        r = http.post(f"{API}/projects/nonexistent/photos",
                      json={"image_base64": "abc"}, headers=admin_headers)
        assert r.status_code == 404


# ---------- Time entries ----------
class TestTimeEntries:
    def test_time_entry_flow(self, http, admin_headers, employee_headers):
        # create project as admin
        pr = http.post(f"{API}/projects", json={"name": "TEST time proj"}, headers=admin_headers)
        pid = pr.json()["id"]

        # employee logs hours
        r = http.post(f"{API}/time-entries", json={
            "project_id": pid, "date": "2026-01-15", "hours": 4.5, "note": "TEST"
        }, headers=employee_headers)
        assert r.status_code == 200, r.text
        entry_id = r.json()["id"]
        assert r.json()["project_name"] == "TEST time proj"

        # hours out of range -> validation error
        r_bad = http.post(f"{API}/time-entries", json={
            "project_id": pid, "date": "2026-01-15", "hours": 30
        }, headers=employee_headers)
        assert r_bad.status_code == 422

        r_bad2 = http.post(f"{API}/time-entries", json={
            "project_id": pid, "date": "2026-01-15", "hours": 0
        }, headers=employee_headers)
        assert r_bad2.status_code == 422

        # project not exists
        r_np = http.post(f"{API}/time-entries", json={
            "project_id": "nope", "date": "2026-01-15", "hours": 1
        }, headers=employee_headers)
        assert r_np.status_code == 404

        # employee list = only own
        r_emp = http.get(f"{API}/time-entries", headers=employee_headers)
        assert r_emp.status_code == 200
        assert all(e["user_name"] == "Erik Andersson" for e in r_emp.json())

        # admin sees all
        r_admin = http.get(f"{API}/time-entries", headers=admin_headers)
        assert r_admin.status_code == 200
        assert any(e["id"] == entry_id for e in r_admin.json())

        # admin ?mine=true = only admin's own (should not include employee's entry)
        r_mine = http.get(f"{API}/time-entries?mine=true", headers=admin_headers)
        assert r_mine.status_code == 200
        assert all(e["user_id"] != r_emp.json()[0]["user_id"] for e in r_mine.json())

        # project stat updated
        p = http.get(f"{API}/projects/{pid}", headers=admin_headers).json()
        assert p["total_hours"] == 4.5

        # employee cannot delete other's entry: create admin entry, employee delete -> 403
        adm_entry = http.post(f"{API}/time-entries", json={
            "project_id": pid, "date": "2026-01-16", "hours": 2
        }, headers=admin_headers).json()
        r_del = http.delete(f"{API}/time-entries/{adm_entry['id']}", headers=employee_headers)
        assert r_del.status_code == 403

        # delete own
        r_ok = http.delete(f"{API}/time-entries/{entry_id}", headers=employee_headers)
        assert r_ok.status_code == 200

        # cleanup
        http.delete(f"{API}/time-entries/{adm_entry['id']}", headers=admin_headers)
        http.delete(f"{API}/projects/{pid}", headers=admin_headers)


# ---------- Materials ----------
class TestMaterials:
    def test_materials_crud(self, http, admin_headers):
        pr = http.post(f"{API}/projects", json={"name": "TEST mat proj"}, headers=admin_headers)
        pid = pr.json()["id"]

        r = http.post(f"{API}/materials", json={
            "project_id": pid, "name": "Cement", "quantity": 10, "unit": "säck",
            "cost": 1500, "supplier": "Byggmax"
        }, headers=admin_headers)
        assert r.status_code == 200
        mid = r.json()["id"]
        assert r.json()["project_name"] == "TEST mat proj"

        # list filtered
        r2 = http.get(f"{API}/materials?project_id={pid}", headers=admin_headers)
        assert r2.status_code == 200
        assert len(r2.json()) == 1

        # project stat
        p = http.get(f"{API}/projects/{pid}", headers=admin_headers).json()
        assert p["material_cost"] == 1500

        # delete
        http.delete(f"{API}/materials/{mid}", headers=admin_headers)
        r3 = http.get(f"{API}/materials?project_id={pid}", headers=admin_headers)
        assert len(r3.json()) == 0

        http.delete(f"{API}/projects/{pid}", headers=admin_headers)


# ---------- Invoices ----------
class TestInvoices:
    def test_invoice_flow(self, http, admin_headers, employee_headers):
        payload = {
            "type": "offert",
            "customer_name": "TEST Kund AB",
            "lines": [
                {"description": "Arbete", "quantity": 10, "unit_price": 750},
                {"description": "Material", "quantity": 1, "unit_price": 2500}
            ],
            "status": "utkast",
            "note": "TEST"
        }
        r = http.post(f"{API}/invoices", json=payload, headers=admin_headers)
        assert r.status_code == 200, r.text
        inv = r.json()
        assert inv["number"].startswith("OFF-")
        assert inv["total"] == 10 * 750 + 2500  # 10000
        inv_id = inv["id"]

        # employee cannot create
        r_emp = http.post(f"{API}/invoices", json=payload, headers=employee_headers)
        assert r_emp.status_code == 403

        # faktura -> FAK number
        r_fak = http.post(f"{API}/invoices", json={**payload, "type": "faktura"}, headers=admin_headers)
        assert r_fak.status_code == 200
        assert r_fak.json()["number"].startswith("FAK-")

        # patch status
        r_ps = http.patch(f"{API}/invoices/{inv_id}/status",
                         json={"status": "accepterad"}, headers=admin_headers)
        assert r_ps.status_code == 200
        assert r_ps.json()["status"] == "accepterad"

        # list
        r_l = http.get(f"{API}/invoices", headers=admin_headers)
        assert r_l.status_code == 200
        assert any(i["id"] == inv_id for i in r_l.json())

        # cleanup
        http.delete(f"{API}/invoices/{inv_id}", headers=admin_headers)
        http.delete(f"{API}/invoices/{r_fak.json()['id']}", headers=admin_headers)


# ---------- Trips ----------
class TestTrips:
    def test_trips_flow(self, http, admin_headers, employee_headers):
        r = http.post(f"{API}/trips", json={
            "date": "2026-01-15", "from_location": "Stockholm", "to_location": "Uppsala",
            "km": 70, "purpose": "TEST"
        }, headers=employee_headers)
        assert r.status_code == 200
        trip_id = r.json()["id"]

        # invalid km
        r_bad = http.post(f"{API}/trips", json={
            "date": "2026-01-15", "from_location": "A", "to_location": "B", "km": 0
        }, headers=employee_headers)
        assert r_bad.status_code == 422

        # employee sees only own
        r_emp = http.get(f"{API}/trips", headers=employee_headers)
        assert all(t["user_name"] == "Erik Andersson" for t in r_emp.json())

        # admin sees all
        r_adm = http.get(f"{API}/trips", headers=admin_headers)
        assert any(t["id"] == trip_id for t in r_adm.json())

        # cleanup
        http.delete(f"{API}/trips/{trip_id}", headers=employee_headers)


# ---------- Dashboard ----------
class TestDashboard:
    def test_dashboard_admin(self, http, admin_headers):
        r = http.get(f"{API}/dashboard", headers=admin_headers)
        assert r.status_code == 200
        d = r.json()
        for key in ["active_projects", "week_hours", "unpaid_total",
                    "material_cost", "km_month", "recent_projects"]:
            assert key in d, f"missing {key}"
        assert isinstance(d["recent_projects"], list)

    def test_dashboard_employee(self, http, employee_headers):
        r = http.get(f"{API}/dashboard", headers=employee_headers)
        assert r.status_code == 200


# ---------- Cleanup ----------
def test_zzz_cleanup_projects(http, admin_headers):
    """Delete any leftover TEST_ projects."""
    projects = http.get(f"{API}/projects", headers=admin_headers).json()
    for p in projects:
        if p["name"].startswith("TEST"):
            http.delete(f"{API}/projects/{p['id']}", headers=admin_headers)
