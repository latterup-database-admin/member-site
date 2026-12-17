import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import ProtectedRoute from "./components/ProtectedRoute";
import AccessPendingPage from "./pages/AccessPendingPage";
import ClassesPage from "./pages/ClassesPage";
import DashboardPage from "./pages/DashboardPage";
import ImportantDatesPage from "./pages/ImportantDatesPage";
import LoginPage from "./pages/LoginPage";
import PaymentsPage from "./pages/PaymentsPage";
import AnnualProfileReviewPage from "./pages/AnnualProfileReviewPage";
import DirectoryPage from "./pages/DirectoryPage";
import ContributionsPage from "./pages/ContributionsPage";
import AdminRoute from "./components/admin/AdminRoute";
import AdminPage from "./pages/AdminPage";
import AdminClassProposalsPage from "./pages/AdminClassProposalsPage";
import AdminContributionApplicationsPage from "./pages/AdminContributionApplicationsPage";
import AdminContributionOpportunitiesPage from "./pages/AdminContributionOpportunitiesPage";
import AdminContributionSettingsPage from "./pages/AdminContributionSettingsPage";
import AdminRegistrationPage from "./pages/AdminRegistrationPage";
import AdminSchoolYearSettingsPage from "./pages/AdminSchoolYearSettingsPage";
import MyClassesPage from "./pages/MyClassesPage";
import TeacherClassManagementPage from "./pages/TeacherClassManagementPage";
import MembershipEnrollmentPage from "./pages/MembershipEnrollmentPage";
import AnnualAgreementsPage from "./pages/AnnualAgreementsPage";
import AdminMembershipEnrollmentPage from "./pages/AdminMemberEnrollmentPage";
import AnnualFeedbackPage from "./pages/AnnualFeedbackPage";
import AdminAnnualFeedbackPage from "./pages/AdminAnnualFeedbackPage";
import AdminFeedbackSummaryPrintPage from "./pages/AdminFeedbackSummaryPrintPage";
import AdminAnnualMeetingPage from "./pages/AdminAnnualMeetingPage";
import AdminHouseholdsPage from "./pages/AdminHouseholdsPage";
import JoinPage from "./pages/JoinPage";
import ApplyPage from "./pages/ApplyPage";
import AdminAdmissionsPage from "./pages/AdminAdmissionsPage";
import AdminFormsPage from "./pages/AdminFormsPage";
import AdminFormEditorPage from "./pages/AdminFormEditorPage";
import AdminFormResponsesPage from "./pages/AdminFormResponsesPage";
import FormsPage from "./pages/FormsPage";
import FormFillPage from "./pages/FormFillPage";
import PublicFormPage from "./pages/PublicFormPage";
import ClassPlannerPage from "./pages/ClassPlannerPage";
import SchedulePrintPage from "./pages/SchedulePrintPage";
import AccountPage from "./pages/AccountPage";
import AdminAnnouncementsPage from "./pages/AdminAnnouncementPage";
import PublicCatalogPage from "./pages/PublicCatalogPage";
import AdminPublicCatalogPage from "./pages/AdminPublicCatalogPage";
import AdminAccessPage from "./pages/AdminAccessPage";
import AdminFinancePage from "./pages/AdminFinancePage";
import PayLinkPage from "./pages/PayLinkPage";
import NotFoundPage from "./pages/NotFoundPage";
import AdminEmailsPage from "./pages/AdminEmailsPage";
import AdminSupportPage from "./pages/AdminSupportPage";
import AdminClassFillPage from "./pages/AdminClassFillPage";
import HelpPage from "./pages/HelpPage";

function ProtectedShell() {
  return (
    <ProtectedRoute>
      <AppShell />
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/join" element={<JoinPage />} />
      <Route path="/public/catalog" element={<PublicCatalogPage />} />
      <Route path="/apply" element={<ApplyPage />} />
      <Route path="/public/catalog" element={<PublicCatalogPage />} />
      <Route path="/f/:slug" element={<PublicFormPage />} />
      <Route path="/pay/:token" element={<PayLinkPage />} />
      <Route path="/access-pending" element={<AccessPendingPage />} />

      <Route element={<ProtectedShell />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/membership-enrollment"
          element={<MembershipEnrollmentPage />}
        />
        <Route path="/important-dates" element={<ImportantDatesPage />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/finance"
          element={
            <AdminRoute>
              <AdminFinancePage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/emails"
          element={
            <AdminRoute>
              <AdminEmailsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/support"
          element={
            <AdminRoute>
              <AdminSupportPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/class-fill"
          element={
            <AdminRoute>
              <AdminClassFillPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/access"
          element={
            <AdminRoute>
              <AdminAccessPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/forms"
          element={
            <AdminRoute>
              <AdminFormsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/public-catalog"
          element={
            <AdminRoute>
              <AdminPublicCatalogPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/forms/:formId"
          element={
            <AdminRoute>
              <AdminFormEditorPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/forms/:formId/responses"
          element={
            <AdminRoute>
              <AdminFormResponsesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/member-requests"
          element={<Navigate to="/admin/households?tab=requests" replace />}
        />
        <Route
          path="/admin/admissions"
          element={
            <AdminRoute>
              <AdminAdmissionsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/classes/proposals"
          element={
            <AdminRoute>
              <AdminClassProposalsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/contributions/applications"
          element={
            <AdminRoute>
              <AdminContributionApplicationsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/contributions/opportunities"
          element={
            <AdminRoute>
              <AdminContributionOpportunitiesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/contributions/settings"
          element={
            <AdminRoute>
              <AdminContributionSettingsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/school-year-settings"
          element={
            <AdminRoute>
              <AdminSchoolYearSettingsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/registration"
          element={
            <AdminRoute>
              <AdminRegistrationPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/membership-enrollment"
          element={
            <AdminRoute>
              <AdminMembershipEnrollmentPage />
            </AdminRoute>
          }
        />

        <Route
          path="/admin/annual-feedback"
          element={
            <AdminRoute>
              <AdminAnnualFeedbackPage />
            </AdminRoute>
          }
        />

        <Route
          path="/annual-profile-review"
          element={<AnnualProfileReviewPage />}
        />
        <Route path="/annual-agreements" element={<AnnualAgreementsPage />} />
        <Route path="/annual-feedback" element={<AnnualFeedbackPage />} />
        <Route
          path="/admin/annual-meeting"
          element={
            <AdminRoute>
              <AdminAnnualMeetingPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/households"
          element={
            <AdminRoute>
              <AdminHouseholdsPage />
            </AdminRoute>
          }
        />

        <Route path="/classes" element={<ClassesPage />} />
        <Route path="/registration" element={<ClassPlannerPage />} />
        <Route path="/my-classes" element={<MyClassesPage />} />
        <Route
          path="/my-classes/:classOfferingId"
          element={<TeacherClassManagementPage />}
        />

        <Route path="/contributions" element={<ContributionsPage />} />
        <Route
          path="/class-proposals"
          element={<Navigate to="/my-classes?propose=1" replace />}
        />
        <Route
          path="/payments"
          element={
            <PaymentsPage
              title="Payments"
              description="View membership dues, class fees, balances, and payment history."
            />
          }
        />
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/forms" element={<FormsPage />} />
        <Route path="/forms/:slug" element={<FormFillPage />} />
        <Route
          path="/admin/announcements"
          element={<AdminAnnouncementsPage />}
        />
      </Route>

      <Route
        path="/admin/annual-feedback/summary"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <AdminFeedbackSummaryPrintPage />
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/schedule/print"
        element={
          <ProtectedRoute>
            <SchedulePrintPage />
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}