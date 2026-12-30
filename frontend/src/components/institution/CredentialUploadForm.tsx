'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Loader2, ExternalLink } from 'lucide-react';
import {
    CredentialSaveError,
    issueCredential,
    retrySaveCredential,
    type CredentialData,
    type CredentialIssueProgressStep,
} from '@/lib/credentialService';
import { isValidAddress } from '@/lib/contracts';
import { validateCredentialDraft } from '@/lib/credentialValidation';
import { toast } from 'sonner';
import { captureException } from '@/lib/debug';
import { CredentialUploadFormSections } from '@/components/institution/credential-upload/CredentialUploadFormSections';
import { useStellarAccount } from '@/contexts/StellarContext';
import { getExplorerTxUrl } from '@/lib/stellar';
import { api } from '@/lib/client/apiClient';
import {
    blocksIssue,
    planRosterLink,
    type RosterLinkPlan,
    type RosterStudentSummary,
} from '@/lib/issueRosterLink';

interface Subject {
    id: string;
    name: string;
    marks: string;
    maxMarks: string;
    grade?: string;
}

interface CredentialUploadFormProps {
    institutionId: string;
    institutionName: string;
    institutionWallet: string;
    onSuccess?: () => void;
}

export function CredentialUploadForm({
    institutionId,
    institutionName,
    institutionWallet,
    onSuccess,
}: CredentialUploadFormProps) {
    const { signer } = useStellarAccount();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [reviewOpen, setReviewOpen] = useState(false);
    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const [progressStep, setProgressStep] = useState<
        'validate' | CredentialIssueProgressStep | null
    >(null);
    const [txHash, setTxHash] = useState<string | null>(null);
    // Issued on Stellar but not saved in Acredia; blocks new submissions
    // until "Retry saving" succeeds (#380).
    const [unsaved, setUnsaved] = useState<CredentialSaveError | null>(null);
    // Who on the roster this credential is for, and what issuing does about it.
    const [rosterStudent, setRosterStudent] = useState<RosterStudentSummary | null>(null);
    const [rosterPlan, setRosterPlan] = useState<RosterLinkPlan | null>(null);
    const [addToRoster, setAddToRoster] = useState(true);
    const [checkingRoster, setCheckingRoster] = useState(false);

    const [formData, setFormData] = useState({
        studentName: '',
        studentWallet: '',
        studentEmail: '',
        credentialType: 'diploma',
        degree: '',
        major: '',
        gpa: '',
        issueDate: new Date().toISOString().split('T')[0],
        expiresAt: '',
    });

    const addSubject = () => {
        const newSubject: Subject = {
            id: Date.now().toString(),
            name: '',
            marks: '',
            maxMarks: '100',
            grade: '',
        };
        setSubjects([...subjects, newSubject]);
    };

    const removeSubject = (id: string) => {
        setSubjects(subjects.filter((subject) => subject.id !== id));
    };

    const updateSubject = (id: string, field: keyof Subject, value: string) => {
        setSubjects(
            subjects.map((subject) =>
                subject.id === id ? { ...subject, [field]: value } : subject,
            ),
        );
    };

    const calculatePercentage = (marks: string, maxMarks: string) => {
        const m = parseFloat(marks);
        const max = parseFloat(maxMarks);
        if (isNaN(m) || isNaN(max) || max === 0) return '';
        return ((m / max) * 100).toFixed(2) + '%';
    };

    const getActiveSubjects = () =>
        subjects
            .filter(
                (subject) =>
                    subject.name.trim() ||
                    subject.marks.trim() ||
                    subject.maxMarks.trim() ||
                    subject.grade?.trim(),
            )
            .map((subject) => ({
                ...subject,
                name: subject.name.trim(),
                marks: subject.marks.trim(),
                maxMarks: subject.maxMarks.trim(),
                grade: subject.grade?.trim(),
            }));

    const getValidationErrors = () =>
        validateCredentialDraft(
            {
                studentName: formData.studentName,
                studentWallet: formData.studentWallet,
                credentialType: formData.credentialType,
                degree: formData.degree,
                gpa: formData.gpa,
                issueDate: formData.issueDate,
                expiresAt: formData.expiresAt,
                subjects,
                file: selectedFile,
            },
            isValidAddress,
        );

    const progressSteps: Array<{ key: 'validate' | CredentialIssueProgressStep; label: string }> = [
        { key: 'validate', label: 'Validate' },
        { key: 'store-document', label: 'Store document' },
        { key: 'simulating', label: 'Simulating' },
        { key: 'awaiting-signature', label: 'Awaiting signature' },
        { key: 'submitting', label: 'Submitting' },
        { key: 'confirming', label: 'Confirming' },
        { key: 'save-database', label: 'Save database' },
    ];

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        const validTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
        if (!validTypes.includes(file.type)) {
            toast.error('Invalid file type. Please upload PDF, JPG, or PNG files only.');
            return;
        }

        // Validate file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            toast.error('File size must be less than 10MB.');
            return;
        }

        setSelectedFile(file);

        // Create preview for images
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewUrl(reader.result as string);
            };
            reader.readAsDataURL(file);
        } else {
            setPreviewUrl(null);
        }

        toast.success('File selected successfully');
    };

    const pickStudent = (student: RosterStudentSummary) => {
        setRosterStudent(student);
        setFormData((current) => ({
            ...current,
            studentName: student.name,
            studentEmail: student.email,
            studentWallet: student.walletAddress ?? '',
        }));
    };

    const clearStudent = () => {
        setRosterStudent(null);
        setFormData((current) => ({
            ...current,
            studentName: '',
            studentEmail: '',
            studentWallet: '',
        }));
    };

    /** Works out how the credential will be tied to the roster (see issueRosterLink). */
    const resolveRosterPlan = async (): Promise<RosterLinkPlan> => {
        const wallet = formData.studentWallet.trim();
        let walletMatch: RosterStudentSummary | null = null;
        if (!rosterStudent) {
            const data = await api.get<{ students: RosterStudentSummary[] }>(
                '/api/institution/students',
                { search: wallet },
            );
            walletMatch = data.students.find((student) => student.walletAddress === wallet) ?? null;
        }
        return planRosterLink({
            picked: rosterStudent,
            walletMatch,
            name: formData.studentName,
            email: formData.studentEmail,
            wallet,
        });
    };

    /**
     * Puts the roster in the state the plan describes, before anything is
     * signed: the confirm step links the credential to the roster entry that
     * holds its wallet, so that entry has to exist first.
     */
    const applyRosterPlan = async (plan: RosterLinkPlan) => {
        if (plan.kind === 'save-wallet') {
            await api.patch(`/api/institution/students/${plan.student.id}`, {
                walletAddress: plan.wallet,
            });
            setRosterStudent({ ...plan.student, walletAddress: plan.wallet });
        } else if (plan.kind === 'add' && addToRoster) {
            const result = await api.post<{
                rejected: Array<{ email: string; error: string }>;
            }>('/api/institution/students', {
                students: [{ name: plan.name, email: plan.email, walletAddress: plan.wallet }],
            });
            if (result.rejected?.length) {
                throw new Error(
                    `Could not add the student to your roster: ${result.rejected[0].error} ` +
                        'Find them with the roster search instead.',
                );
            }
        }
    };

    const resetForm = () => {
        setFormData({
            studentName: '',
            studentWallet: '',
            studentEmail: '',
            credentialType: 'diploma',
            degree: '',
            major: '',
            gpa: '',
            issueDate: new Date().toISOString().split('T')[0],
            expiresAt: '',
        });
        setSelectedFile(null);
        setPreviewUrl(null);
        setSubjects([]);
        setValidationErrors([]);
        setProgressStep(null);
        setTxHash(null);
        setUnsaved(null);
        setRosterStudent(null);
        setRosterPlan(null);
        setAddToRoster(true);
    };

    const handleRetrySave = async () => {
        if (!unsaved || isSubmitting) {
            return;
        }

        setIsSubmitting(true);
        toast.loading('Saving credential...', { id: 'issue-credential' });
        try {
            await retrySaveCredential(unsaved);
            toast.success(`Credential saved. Token ID: ${unsaved.tokenId}`, { id: 'issue-credential' });
            resetForm();
            onSuccess?.();
        } catch (error: unknown) {
            captureException(error, { context: 'handleRetrySave' });
            toast.error(
                `Still could not save the credential: ${error instanceof Error ? error.message : String(error)}`,
                { id: 'issue-credential' },
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting || unsaved) {
            return;
        }

        setProgressStep('validate');
        const errors = getValidationErrors();
        setValidationErrors(errors);

        if (errors.length > 0) {
            toast.error(errors[0]);
            return;
        }

        setCheckingRoster(true);
        try {
            setRosterPlan(await resolveRosterPlan());
            setAddToRoster(true);
        } catch (error: unknown) {
            toast.error(
                `Could not check your roster: ${error instanceof Error ? error.message : String(error)}`,
            );
            return;
        } finally {
            setCheckingRoster(false);
        }

        setReviewOpen(true);
    };

    const handleConfirmIssue = async () => {
        if (isSubmitting || unsaved) {
            return;
        }

        const errors = getValidationErrors();
        setValidationErrors(errors);

        if (errors.length > 0) {
            toast.error(errors[0]);
            setReviewOpen(false);
            return;
        }

        // Guards on the signer: it is null in exactly the cases where there is
        // nothing to sign with, which is what issuance actually needs
        // (ACREDIA-STELLAR#3).
        if (!signer || !selectedFile) {
            toast.error('Please connect your wallet first');
            return;
        }

        if (!rosterPlan || blocksIssue(rosterPlan)) {
            setReviewOpen(false);
            return;
        }

        setReviewOpen(false);
        setIsSubmitting(true);
        setProgressStep('validate');

        try {
            try {
                await applyRosterPlan(rosterPlan);
            } catch (error: unknown) {
                // Nothing has been signed yet, so this is an input problem to
                // fix, not a failed issuance.
                toast.error(error instanceof Error ? error.message : String(error), {
                    id: 'issue-credential',
                });
                setProgressStep(null);
                return;
            }

            const activeSubjects = getActiveSubjects();
            const credentialData: CredentialData = {
                studentName: formData.studentName.trim(),
                studentWallet: formData.studentWallet.trim(),
                studentEmail: formData.studentEmail || undefined,
                credentialType: formData.credentialType,
                degree: formData.degree.trim(),
                major: formData.major.trim() || undefined,
                gpa: formData.gpa.trim() || undefined,
                issueDate: formData.issueDate,
                expiresAt: formData.expiresAt || undefined,
                institutionId,
                institutionName,
                institutionWallet,
                file: selectedFile,
                subjects: activeSubjects.length > 0 ? activeSubjects : undefined,
            };

            setTxHash(null);
            toast.loading('Issuing credential...', { id: 'issue-credential' });

            const result = await issueCredential(credentialData, signer, (step, hash) => {
                setProgressStep(step);
                if (hash) {
                    setTxHash(hash);
                }
            });

            toast.success('Credential issued successfully!', { id: 'issue-credential' });
            toast.success(`Token ID: ${result.tokenId}`, { duration: 5000 });
            toast.success(`Transaction: ${result.transactionHash.slice(0, 10)}...`, {
                duration: 5000,
            });

            resetForm();
            onSuccess?.();
        } catch (error: unknown) {
            captureException(error, { context: 'handleConfirmIssue' });
            if (error instanceof CredentialSaveError) {
                setUnsaved(error);
                toast.warning('Credential issued on Stellar but not yet saved in Acredia. Retry saving below.', {
                    id: 'issue-credential',
                    duration: 8000,
                });
                return;
            }
            toast.error((error instanceof Error ? error.message : String(error)) || 'Failed to issue credential', {
                id: 'issue-credential',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Card className="p-6 sm:p-8">
            <h2 className="mb-6 text-xl font-bold text-foreground">Issue new credential</h2>

            <form onSubmit={handleSubmit} className="space-y-6">
                {validationErrors.length > 0 && (
                    <div className="rounded-lg border border-destructive/25 bg-destructive/8 p-3">
                        {validationErrors.map((error) => (
                            <p key={error} className="text-sm text-destructive">
                                {error}
                            </p>
                        ))}
                    </div>
                )}

                <CredentialUploadFormSections
                    formData={formData}
                    setFormData={setFormData}
                    subjects={subjects}
                    addSubject={addSubject}
                    removeSubject={removeSubject}
                    updateSubject={updateSubject}
                    calculatePercentage={calculatePercentage}
                    selectedFile={selectedFile}
                    previewUrl={previewUrl}
                    handleFileChange={handleFileChange}
                    rosterStudent={rosterStudent}
                    onPickStudent={pickStudent}
                    onClearStudent={clearStudent}
                />

                {/* Submit Button */}
                <div className="pt-4">
                    {progressStep && (
                        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
                            {progressSteps.map((step, index) => {
                                const activeIndex = progressSteps.findIndex(
                                    (item) => item.key === progressStep,
                                );
                                const isComplete = activeIndex > index;
                                const isActive = progressStep === step.key;

                                return (
                                    <div
                                        key={step.key}
                                        className={`rounded-lg border p-2 text-xs font-medium ${
                                            isComplete || isActive
                                                ? 'border-primary/25 bg-primary/8 text-primary'
                                                : 'border-border bg-secondary text-muted-foreground'
                                        }`}
                                    >
                                        {isComplete
                                            ? 'Done '
                                            : isActive && isSubmitting
                                              ? '* '
                                              : ''}
                                        {step.label}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    {txHash && (
                        <div className="mb-4 flex items-center justify-between rounded-lg border border-primary/25 bg-primary/8 p-3 text-xs">
                            <span className="font-mono text-muted-foreground">
                                Tx: {txHash.slice(0, 10)}...{txHash.slice(-8)}
                            </span>
                            <a
                                href={getExplorerTxUrl(txHash)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                            >
                                View on Stellar Explorer <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                        </div>
                    )}
                    {unsaved && (
                        <div className="mb-4 space-y-2 rounded-lg border border-warning/25 bg-warning/8 p-3 text-sm">
                            <p className="font-semibold text-foreground">
                                Credential issued on Stellar, but not yet saved in Acredia.
                            </p>
                            <p className="text-muted-foreground">
                                Token ID {unsaved.tokenId}. Do not issue it again; retry saving the details instead.{' '}
                                <a
                                    href={getExplorerTxUrl(unsaved.transactionHash)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                                >
                                    View transaction <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                            </p>
                            <Button type="button" variant="outline" onClick={handleRetrySave} disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    'Retry saving'
                                )}
                            </Button>
                        </div>
                    )}
                    <Button
                        type="submit"
                        disabled={isSubmitting || checkingRoster || !selectedFile || unsaved !== null}
                        className="w-full "
                    >
                        {checkingRoster ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                Checking roster...
                            </>
                        ) : isSubmitting ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                Issuing Credential...
                            </>
                        ) : (
                            'Issue Credential'
                        )}
                    </Button>
                </div>
            </form>

            <Dialog open={reviewOpen} onOpenChange={(open) => !isSubmitting && setReviewOpen(open)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Review Credential</DialogTitle>
                        <DialogDescription>
                            Confirm these details before wallet signing.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 text-sm">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <p className="text-muted-foreground">Student</p>
                                <p className="font-medium text-foreground">
                                    {formData.studentName || 'N/A'}
                                </p>
                            </div>
                            <div>
                                <p className="text-muted-foreground">Credential</p>
                                <p className="font-medium text-foreground">
                                    {formData.credentialType}
                                </p>
                            </div>
                            <div>
                                <p className="text-muted-foreground">Degree</p>
                                <p className="font-medium text-foreground">
                                    {formData.degree || 'N/A'}
                                </p>
                            </div>
                            <div>
                                <p className="text-muted-foreground">Issue Date</p>
                                <p className="font-medium text-foreground">
                                    {formData.issueDate || 'N/A'}
                                </p>
                            </div>
                            <div>
                                <p className="text-muted-foreground">Expires</p>
                                <p className="font-medium text-foreground">
                                    {formData.expiresAt
                                        ? `Valid through ${formData.expiresAt} (UTC)`
                                        : 'Never'}
                                </p>
                            </div>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Student Wallet</p>
                            <p className="break-all font-medium text-foreground">
                                {formData.studentWallet || 'N/A'}
                            </p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Document</p>
                            <p className="font-medium text-foreground">
                                {selectedFile?.name || 'N/A'}
                            </p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Subjects</p>
                            <p className="font-medium text-foreground">
                                {getActiveSubjects().length}
                            </p>
                        </div>
                        {rosterPlan && (
                            <RosterPlanNotice
                                plan={rosterPlan}
                                addToRoster={addToRoster}
                                onAddToRosterChange={setAddToRoster}
                            />
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReviewOpen(false)}
                            disabled={isSubmitting}
                        >
                            Back
                        </Button>
                        <Button
                            type="button"
                            onClick={handleConfirmIssue}
                            disabled={isSubmitting || !rosterPlan || blocksIssue(rosterPlan)}
                            className=""
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Issuing...
                                </>
                            ) : (
                                'Confirm and Sign'
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}

/** What issuing will do about the roster, shown before the wallet signs. */
function RosterPlanNotice({
    plan,
    addToRoster,
    onAddToRosterChange,
}: {
    plan: RosterLinkPlan;
    addToRoster: boolean;
    onAddToRosterChange: (value: boolean) => void;
}) {
    if (plan.kind === 'linked') {
        return (
            <div className="rounded-lg border border-success/25 bg-success/8 p-3" data-roster-plan="linked">
                <p className="text-foreground">
                    Linked to <strong>{plan.student.name}</strong> on your roster. It will appear on
                    their dashboard.
                </p>
            </div>
        );
    }
    if (plan.kind === 'save-wallet') {
        return (
            <div className="rounded-lg border border-info/25 bg-info/8 p-3" data-roster-plan="save-wallet">
                <p className="text-foreground">
                    This wallet will be saved to <strong>{plan.student.name}</strong>&apos;s roster
                    record, so the credential appears on their dashboard.
                </p>
            </div>
        );
    }
    if (plan.kind === 'wallet-mismatch') {
        return (
            <div className="rounded-lg border border-destructive/25 bg-destructive/8 p-3" data-roster-plan="wallet-mismatch">
                <p className="text-destructive">
                    This wallet is not the one on file for {plan.student.name}. Issue to the wallet on
                    their roster record, or update it on the Students page first.
                </p>
            </div>
        );
    }
    if (plan.kind === 'add') {
        return (
            <div className="space-y-2 rounded-lg border border-warning/25 bg-warning/8 p-3" data-roster-plan="add">
                <p className="text-foreground">
                    <strong>{plan.name}</strong> is not on your roster.
                </p>
                <label className="flex items-start gap-2 text-foreground">
                    <input
                        id="addToRoster"
                        type="checkbox"
                        className="mt-1"
                        checked={addToRoster}
                        onChange={(e) => onAddToRosterChange(e.target.checked)}
                    />
                    <span>
                        Add them to the roster ({plan.email}) so the credential appears on their
                        dashboard. You can send their invite from the Students page.
                    </span>
                </label>
                {!addToRoster && (
                    <p className="text-xs text-muted-foreground">
                        Without a roster record the credential stays verifiable, but it appears on no
                        student&apos;s dashboard.
                    </p>
                )}
            </div>
        );
    }
    return (
        <div className="rounded-lg border border-warning/25 bg-warning/8 p-3" data-roster-plan="cannot-add">
            <p className="text-foreground">
                This student is not on your roster, and there is no email to add them with. The
                credential stays verifiable but appears on no student&apos;s dashboard. Go back and add
                their email to put them on the roster.
            </p>
        </div>
    );
}
