import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Box, Flex, VStack, HStack, Text, Heading, Button, IconButton, Icon,
    Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton,
    FormControl, FormLabel, FormErrorMessage, Input, Select, Textarea, Checkbox, Badge, Divider,
    SimpleGrid, Tooltip, useToast
} from '@chakra-ui/react';
import {
    FaFilePdf, FaArrowUp, FaArrowDown,
    FaPlus, FaTrash, FaUndo, FaBuilding, FaCheckCircle, FaEdit, FaEye
} from 'react-icons/fa';
import html2pdf from 'html2pdf.js';
import api from '../../api/axios';
import {
    FIXED_JOINING_HEADER_IMAGE,
    FIXED_JOINING_STAMP_IMAGE,
    buildDefaultRuleDescription,
    createDefaultJoiningLetterRules,
    formatLetterDate,
    getSalutationName,
    buildJoiningLetterMarkup,
    generateJoiningLetterHtml,
} from '../../utils/joiningLetterGenerator';

const fetchAsDataUrl = async (url) => {
    if (!url) return '';
    if (url.startsWith('data:')) return url;
    try {
        const resp = await fetch(url, { mode: 'cors' });
        if (!resp.ok) return url;
        const blob = await resp.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url);
            reader.onerror = () => resolve(url);
            reader.readAsDataURL(blob);
        });
    } catch {
        return url;
    }
};

const getTodayIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const normalizeIsoDate = (val) => {
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const sortRulesCheckedFirst = (rulesList) => {
    const checked = rulesList.filter((r) => r.enabled);
    const unchecked = rulesList.filter((r) => !r.enabled);
    return [...checked, ...unchecked];
};

const JoiningLetterModal = ({
    isOpen,
    onClose,
    employee,
    companiesData = [],
    companyList = [],
    allEmployees = [],
    onAttachedSuccess,
    onAttachLocalFile,
}) => {
    const toast = useToast();
    const iframeRef = useRef(null);
    const designationInputRef = useRef(null);

    const [selectedCompanyName, setSelectedCompanyName] = useState('');
    const [recipientName, setRecipientName] = useState('');
    const [designation, setDesignation] = useState('');
    const [effectiveDate, setEffectiveDate] = useState(getTodayIso());
    const [letterDate, setLetterDate] = useState(getTodayIso());
    const [salary, setSalary] = useState('');
    const [subject, setSubject] = useState('');
    const [isCustomSubject, setIsCustomSubject] = useState(false);
    const [openingParagraph, setOpeningParagraph] = useState('');
    const [isCustomOpening, setIsCustomOpening] = useState(false);
    const [closingParagraph, setClosingParagraph] = useState('');
    const [isCustomClosing, setIsCustomClosing] = useState(false);
    const [signatoryName, setSignatoryName] = useState('');
    const [signatoryDesignation, setSignatoryDesignation] = useState('');
    const [separateAcceptancePage, setSeparateAcceptancePage] = useState(true);
    const [rules, setRules] = useState([]);

    const [newRuleTitle, setNewRuleTitle] = useState('');
    const [newRuleDescription, setNewRuleDescription] = useState('');
    const [showAddRuleForm, setShowAddRuleForm] = useState(false);

    const [fixedHeaderDataUrl, setFixedHeaderDataUrl] = useState('');
    const [fixedStampDataUrl, setFixedStampDataUrl] = useState('');
    const [isAttachingPdf, setIsAttachingPdf] = useState(false);
    const [mobileViewTab, setMobileViewTab] = useState('edit'); // 'edit' | 'preview'
    const [hasLoadedSavedDraft, setHasLoadedSavedDraft] = useState(false);

    const draftStorageKey = employee?._id ? `uni_joining_letter_draft_v2_${employee._id}` : null;

    // Combined list of unique company options (full objects + string fallbacks)
    const companyOptions = useMemo(() => {
        const map = new Map();
        (companiesData || []).forEach((c) => {
            if (c?.companyName) {
                map.set(c.companyName.trim().toLowerCase(), c);
            }
        });
        (companyList || []).forEach((name) => {
            const clean = (name || '').trim();
            if (clean && !map.has(clean.toLowerCase())) {
                map.set(clean.toLowerCase(), { companyName: clean });
            }
        });
        if (employee?.company) {
            const clean = employee.company.trim();
            if (clean && !map.has(clean.toLowerCase())) {
                map.set(clean.toLowerCase(), { companyName: clean });
            }
        }
        return Array.from(map.values());
    }, [companiesData, companyList, employee?.company]);

    const selectedCompanyObj = useMemo(() => {
        if (!selectedCompanyName) return companyOptions[0] || null;
        return (
            companyOptions.find(
                (c) => (c.companyName || '').trim().toLowerCase() === selectedCompanyName.trim().toLowerCase()
            ) || { companyName: selectedCompanyName }
        );
    }, [companyOptions, selectedCompanyName]);

    const isDesignationEmpty = !designation.trim();

    // Initialize modal state whenever opened for an employee
    useEffect(() => {
        if (!isOpen || !employee) return;

        const defaultCompany =
            (employee.company || '').trim() ||
            companyOptions[0]?.companyName ||
            'UNIQUE ENGINEERING';
        const defaultDesig = (employee.designation || '').trim();
        const defaultSalary = employee.salary !== undefined && employee.salary !== null ? String(employee.salary) : '0';
        const defaultEffDate = normalizeIsoDate(employee.joiningDate) || getTodayIso();
        const defaultLetDate = getTodayIso();
        const defaultRecipient = getSalutationName(employee.name, employee.gender);

        let loadedDraft = null;
        if (draftStorageKey) {
            try {
                const raw = localStorage.getItem(draftStorageKey);
                if (raw) loadedDraft = JSON.parse(raw);
            } catch {
                loadedDraft = null;
            }
        }

        if (loadedDraft && Array.isArray(loadedDraft.rules)) {
            setSelectedCompanyName(loadedDraft.selectedCompanyName || defaultCompany);
            setRecipientName(loadedDraft.recipientName || defaultRecipient);
            setDesignation(loadedDraft.designation !== undefined ? loadedDraft.designation : defaultDesig);
            setEffectiveDate(loadedDraft.effectiveDate || defaultEffDate);
            setLetterDate(loadedDraft.letterDate || defaultLetDate);
            setSalary(loadedDraft.salary !== undefined ? String(loadedDraft.salary) : defaultSalary);
            setSubject(loadedDraft.subject || '');
            setIsCustomSubject(Boolean(loadedDraft.isCustomSubject));
            setOpeningParagraph(loadedDraft.openingParagraph || '');
            setIsCustomOpening(Boolean(loadedDraft.isCustomOpening));
            setClosingParagraph(loadedDraft.closingParagraph || '');
            setIsCustomClosing(Boolean(loadedDraft.isCustomClosing));
            setSignatoryName(loadedDraft.signatoryName || '');
            setSignatoryDesignation(loadedDraft.signatoryDesignation || '');
            setSeparateAcceptancePage(loadedDraft.separateAcceptancePage !== false);
            setRules(sortRulesCheckedFirst(loadedDraft.rules));
            setHasLoadedSavedDraft(true);
        } else {
            const compUpper = defaultCompany.toUpperCase();
            setSelectedCompanyName(defaultCompany);
            setRecipientName(defaultRecipient);
            setDesignation(defaultDesig);
            setEffectiveDate(defaultEffDate);
            setLetterDate(defaultLetDate);
            setSalary(defaultSalary);
            setSubject(defaultDesig ? `Appointment for the Position of ${defaultDesig}.` : `Appointment Letter.`);
            setIsCustomSubject(false);
            setOpeningParagraph(
                defaultDesig
                    ? `We are pleased to appoint you as a ${defaultDesig} at ${compUpper}, effective from ${formatLetterDate(defaultEffDate)}, subject to the following terms and conditions.`
                    : `We are pleased to appoint you at ${compUpper}, effective from ${formatLetterDate(defaultEffDate)}, subject to the following terms and conditions.`
            );
            setIsCustomOpening(false);
            setClosingParagraph(
                `We welcome you to ${compUpper} and look forward to your contribution to the growth and success of our organization. We wish you a successful career with us.`
            );
            setIsCustomClosing(false);
            setSignatoryName('');
            setSignatoryDesignation('');
            setSeparateAcceptancePage(true);
            setRules(
                sortRulesCheckedFirst(
                    createDefaultJoiningLetterRules({
                        designation: defaultDesig,
                        salary: defaultSalary,
                        companyName: compUpper,
                    })
                )
            );
            setHasLoadedSavedDraft(false);
        }

        setShowAddRuleForm(false);
        setNewRuleTitle('');
        setNewRuleDescription('');
        setMobileViewTab('edit');
    }, [isOpen, employee?._id]);

    // Auto-save per-employee draft to localStorage
    useEffect(() => {
        if (!isOpen || !draftStorageKey || rules.length === 0) return;
        try {
            localStorage.setItem(
                draftStorageKey,
                JSON.stringify({
                    selectedCompanyName,
                    recipientName,
                    designation,
                    effectiveDate,
                    letterDate,
                    salary,
                    subject,
                    isCustomSubject,
                    openingParagraph,
                    isCustomOpening,
                    closingParagraph,
                    isCustomClosing,
                    signatoryName,
                    signatoryDesignation,
                    separateAcceptancePage,
                    rules,
                })
            );
        } catch {
            // ignore quota errors
        }
    }, [
        isOpen,
        draftStorageKey,
        selectedCompanyName,
        recipientName,
        designation,
        effectiveDate,
        letterDate,
        salary,
        subject,
        isCustomSubject,
        openingParagraph,
        isCustomOpening,
        closingParagraph,
        isCustomClosing,
        signatoryName,
        signatoryDesignation,
        separateAcceptancePage,
        rules,
    ]);

    // Sync auto-generated templates when Designation, Salary, Effective Date, or Company changes (unless manually customized)
    useEffect(() => {
        if (!isOpen) return;
        const cleanDesig = (designation || '').trim();
        const compUpper = ((selectedCompanyObj?.companyName || selectedCompanyName || 'UNIQUE ENGINEERING')).trim().toUpperCase();
        const effFormatted = formatLetterDate(effectiveDate || letterDate);

        if (!isCustomSubject) {
            setSubject(cleanDesig ? `Appointment for the Position of ${cleanDesig}.` : `Appointment Letter.`);
        }
        if (!isCustomOpening) {
            setOpeningParagraph(
                cleanDesig
                    ? `We are pleased to appoint you as a ${cleanDesig} at ${compUpper}, effective from ${effFormatted}, subject to the following terms and conditions.`
                    : `We are pleased to appoint you at ${compUpper}, effective from ${effFormatted}, subject to the following terms and conditions.`
            );
        }
        if (!isCustomClosing) {
            setClosingParagraph(
                `We welcome you to ${compUpper} and look forward to your contribution to the growth and success of our organization. We wish you a successful career with us.`
            );
        }

        setRules((prev) =>
            prev.map((r) => {
                if (r.isCustom || r.isCustomDescription) return r;
                const fresh = buildDefaultRuleDescription(r.id, {
                    designation: cleanDesig,
                    salary,
                    companyName: compUpper,
                });
                return fresh ? { ...r, description: fresh } : r;
            })
        );
    }, [designation, salary, effectiveDate, letterDate, selectedCompanyName, selectedCompanyObj?.companyName, isOpen]);

    // Preload the two fixed header & signed stamp images as inline Base64 data URLs for reliable PDF & iframe rendering
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;

        const loadFixedAssets = async () => {
            const [resolvedHeader, resolvedStamp] = await Promise.all([
                fetchAsDataUrl(FIXED_JOINING_HEADER_IMAGE),
                fetchAsDataUrl(FIXED_JOINING_STAMP_IMAGE),
            ]);
            if (!cancelled) {
                setFixedHeaderDataUrl(resolvedHeader);
                setFixedStampDataUrl(resolvedStamp);
            }
        };

        loadFixedAssets();
        return () => {
            cancelled = true;
        };
    }, [isOpen]);

    const letterConfig = useMemo(
        () => ({
            company: selectedCompanyObj,
            companyNameOverride: selectedCompanyName,
            fixedHeaderDataUrl,
            fixedStampDataUrl,
            letterDate,
            effectiveDate,
            recipientName,
            designation,
            subject,
            openingParagraph,
            closingParagraph,
            rules,
            signatoryName,
            signatoryDesignation,
            separateAcceptancePage,
        }),
        [
            selectedCompanyObj,
            selectedCompanyName,
            fixedHeaderDataUrl,
            fixedStampDataUrl,
            letterDate,
            effectiveDate,
            recipientName,
            designation,
            subject,
            openingParagraph,
            closingParagraph,
            rules,
            signatoryName,
            signatoryDesignation,
            separateAcceptancePage,
        ]
    );

    const previewHtml = useMemo(() => generateJoiningLetterHtml(letterConfig), [letterConfig]);

    // Toggle rule checkbox: checking moves it upward into the checked rules group; unchecking moves it below
    const handleToggleRule = (ruleId) => {
        setRules((prev) => {
            const target = prev.find((r) => r.id === ruleId);
            if (!target) return prev;
            const nextEnabled = !target.enabled;
            const updatedTarget = { ...target, enabled: nextEnabled };
            const others = prev.filter((r) => r.id !== ruleId);
            const checkedOthers = others.filter((r) => r.enabled);
            const uncheckedOthers = others.filter((r) => !r.enabled);
            if (nextEnabled) {
                return [...checkedOthers, updatedTarget, ...uncheckedOthers];
            }
            return [...checkedOthers, updatedTarget, ...uncheckedOthers];
        });
    };

    const handleMoveRule = (ruleId, direction) => {
        setRules((prev) => {
            const checked = prev.filter((r) => r.enabled);
            const unchecked = prev.filter((r) => !r.enabled);
            const idx = checked.findIndex((r) => r.id === ruleId);
            if (idx === -1) return prev;
            const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (targetIdx < 0 || targetIdx >= checked.length) return prev;
            const reordered = [...checked];
            const [moved] = reordered.splice(idx, 1);
            reordered.splice(targetIdx, 0, moved);
            return [...reordered, ...unchecked];
        });
    };

    const handleRuleDescriptionChange = (ruleId, newDesc) => {
        setRules((prev) =>
            prev.map((r) =>
                r.id === ruleId
                    ? { ...r, description: newDesc, isCustomDescription: true }
                    : r
            )
        );
    };

    const handleRuleTitleChange = (ruleId, newTitle) => {
        setRules((prev) =>
            prev.map((r) => (r.id === ruleId ? { ...r, title: newTitle } : r))
        );
    };

    const handleResetSingleRule = (ruleId) => {
        const compUpper = ((selectedCompanyObj?.companyName || selectedCompanyName || 'UNIQUE ENGINEERING')).trim().toUpperCase();
        const freshDesc = buildDefaultRuleDescription(ruleId, {
            designation,
            salary,
            companyName: compUpper,
        });
        setRules((prev) =>
            prev.map((r) =>
                r.id === ruleId
                    ? { ...r, description: freshDesc, isCustomDescription: false }
                    : r
            )
        );
    };

    const handleAddCustomRule = () => {
        if (!newRuleTitle.trim() || !newRuleDescription.trim()) {
            toast({
                title: 'Enter Rule Title & Description',
                status: 'warning',
                duration: 2200,
            });
            return;
        }
        const customRule = {
            id: `custom_${Date.now()}`,
            title: newRuleTitle.trim(),
            description: newRuleDescription.trim(),
            enabled: true,
            isCustom: true,
            isCustomDescription: true,
        };
        setRules((prev) => {
            const checked = prev.filter((r) => r.enabled);
            const unchecked = prev.filter((r) => !r.enabled);
            return [...checked, customRule, ...unchecked];
        });
        setNewRuleTitle('');
        setNewRuleDescription('');
        setShowAddRuleForm(false);
    };

    const handleDeleteCustomRule = (ruleId) => {
        setRules((prev) => prev.filter((r) => r.id !== ruleId));
    };

    const handleResetAllToDefault = () => {
        if (!employee) return;
        if (draftStorageKey) {
            localStorage.removeItem(draftStorageKey);
        }
        const defaultCompany =
            (employee.company || '').trim() ||
            companyOptions[0]?.companyName ||
            'UNIQUE ENGINEERING';
        const compUpper = defaultCompany.toUpperCase();
        const defaultDesig = (employee.designation || '').trim();
        const defaultSalary = employee.salary !== undefined && employee.salary !== null ? String(employee.salary) : '0';
        const defaultEffDate = normalizeIsoDate(employee.joiningDate) || getTodayIso();

        setSelectedCompanyName(defaultCompany);
        setRecipientName(getSalutationName(employee.name, employee.gender));
        setDesignation(defaultDesig);
        setEffectiveDate(defaultEffDate);
        setLetterDate(getTodayIso());
        setSalary(defaultSalary);
        setIsCustomSubject(false);
        setIsCustomOpening(false);
        setIsCustomClosing(false);
        setSubject(defaultDesig ? `Appointment for the Position of ${defaultDesig}.` : `Appointment Letter.`);
        setOpeningParagraph(
            defaultDesig
                ? `We are pleased to appoint you as a ${defaultDesig} at ${compUpper}, effective from ${formatLetterDate(defaultEffDate)}, subject to the following terms and conditions.`
                : `We are pleased to appoint you at ${compUpper}, effective from ${formatLetterDate(defaultEffDate)}, subject to the following terms and conditions.`
        );
        setClosingParagraph(
            `We welcome you to ${compUpper} and look forward to your contribution to the growth and success of our organization. We wish you a successful career with us.`
        );
        setSignatoryName('');
        setSignatoryDesignation('');
        setSeparateAcceptancePage(true);
        setRules(
            sortRulesCheckedFirst(
                createDefaultJoiningLetterRules({
                    designation: defaultDesig,
                    salary: defaultSalary,
                    companyName: compUpper,
                })
            )
        );
        setHasLoadedSavedDraft(false);
        toast({ title: 'Reset to Employee Defaults', status: 'info', duration: 2000 });
    };

    const generatePdfBlob = async () => {
        const [resolvedHeader, resolvedStamp] = await Promise.all([
            fixedHeaderDataUrl ? Promise.resolve(fixedHeaderDataUrl) : fetchAsDataUrl(FIXED_JOINING_HEADER_IMAGE),
            fixedStampDataUrl ? Promise.resolve(fixedStampDataUrl) : fetchAsDataUrl(FIXED_JOINING_STAMP_IMAGE),
        ]);

        const { css, bodyHtml } = buildJoiningLetterMarkup({
            ...letterConfig,
            fixedHeaderDataUrl: resolvedHeader,
            fixedStampDataUrl: resolvedStamp,
        });

        // Do NOT mount with position:fixed; left:-9999px because html2pdf clones the element
        // into its own viewport overlay container and an off-screen fixed child renders blank.
        const container = document.createElement('div');
        container.style.width = '100%';
        container.style.background = '#ffffff';
        container.style.color = '#000000';
        container.innerHTML = `<style>${css}</style>${bodyHtml}`;

        const opt = {
            margin: [8, 10, 8, 10],
            filename: `${(employee?.name || 'Employee').replace(/[^a-z0-9]+/gi, '_')}_Joining_Letter.pdf`,
            image: { type: 'jpeg', quality: 0.96 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                allowTaint: true,
                logging: false,
                backgroundColor: '#ffffff',
                scrollX: 0,
                scrollY: 0,
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak: {
                mode: ['css'],
                avoid: ['.jl-rule-block', '.jl-closing-para', '.jl-page-two-section'],
            },
        };

        return await html2pdf().set(opt).from(container).outputPdf('blob');
    };

    const handleSaveAndAttach = async () => {
        if (!designation.trim()) {
            toast({
                title: 'Designation Required',
                description: 'Please enter employee designation before generating joining letter.',
                status: 'error',
                duration: 3000,
            });
            designationInputRef.current?.focus();
            return;
        }
        const enabledCount = rules.filter((r) => r.enabled).length;
        if (enabledCount === 0) {
            toast({ title: 'Select at least one rule', status: 'warning', duration: 2500 });
            return;
        }
        setIsAttachingPdf(true);
        try {
            const blob = await generatePdfBlob();
            const safeName = (employee?.name || 'Employee').trim().replace(/[^a-z0-9]+/gi, '_');
            const pdfFile = new File([blob], `${safeName}_Joining_Letter.pdf`, { type: 'application/pdf' });

            if (employee?._id) {
                const formPayload = new FormData();
                // Append text fields BEFORE file so Multer diskStorage sees req.body.empId
                formPayload.append('empId', employee.empId || '');
                formPayload.append('title', `Joining Letter - ${designation || 'Staff'} (${formatLetterDate(effectiveDate)})`);
                formPayload.append('joiningLetter', pdfFile);

                const res = await api.post(`/employee-master/${employee._id}/joining-letter`, formPayload);
                if (res.data?.success) {
                    toast({
                        title: 'Joining Letter Generated & Attached',
                        description: 'Generated PDF attached to employee record.',
                        status: 'success',
                        duration: 3000,
                    });
                    if (onAttachedSuccess) {
                        onAttachedSuccess(res.data.data);
                    }
                    onClose();
                }
            } else if (onAttachLocalFile) {
                onAttachLocalFile(pdfFile);
                toast({
                    title: 'Joining Letter Attached to Form',
                    description: 'PDF will be uploaded when you save the employee.',
                    status: 'success',
                    duration: 3000,
                });
                onClose();
            }
        } catch (err) {
            console.error('Failed to attach joining letter:', err);
            toast({
                title: 'Attach Failed',
                description: err.response?.data?.message || err.message || 'Could not save joining letter',
                status: 'error',
                duration: 3500,
            });
        } finally {
            setIsAttachingPdf(false);
        }
    };

    const checkedRules = rules.filter((r) => r.enabled);
    const uncheckedRules = rules.filter((r) => !r.enabled);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="full"
            isCentered
        >
            <ModalOverlay backdropFilter="blur(6px)" bg="blackAlpha.700" />
            <ModalContent
                maxW={{ base: '100vw', xl: '96vw' }}
                w="100%"
                h={{ base: '100vh', xl: '94vh' }}
                maxH={{ base: '100vh', xl: '94vh' }}
                my={{ base: 0, xl: 'auto' }}
                borderRadius={{ base: 'none', xl: '2xl' }}
                overflow="hidden"
                display="flex"
                flexDirection="column"
                boxShadow="2xl"
            >
                <ModalHeader
                    flexShrink={0}
                    bgGradient="linear(to-r, #0F172A, #1E3A8A)"
                    color="white"
                    py={3.5}
                    px={{ base: 4, md: 6 }}
                    borderBottom="1px solid"
                    borderColor="whiteAlpha.200"
                >
                    <Flex justify="space-between" align="center" gap={3} pr={10}>
                        <HStack spacing={3}>
                            <Flex w="40px" h="40px" bg="whiteAlpha.200" borderRadius="xl" align="center" justify="center" flexShrink={0}>
                                <Icon as={FaFilePdf} fontSize="xl" color="cyan.200" />
                            </Flex>
                            <Box>
                                <HStack spacing={2} wrap="wrap">
                                    <Heading size="sm" fontWeight="800" letterSpacing="0.2px">
                                        Joining / Appointment Letter Studio
                                    </Heading>
                                    {employee?.empId && (
                                        <Badge colorScheme="cyan" variant="solid" fontSize="10px" px={2} py={0.5} borderRadius="md">
                                            ID: {employee.empId}
                                        </Badge>
                                    )}
                                    {hasLoadedSavedDraft && (
                                        <Badge colorScheme="yellow" variant="solid" fontSize="10px" px={2} py={0.5} borderRadius="md">
                                            Saved Custom Draft
                                        </Badge>
                                    )}
                                </HStack>
                                <Text fontSize="xs" color="blue.100" mt={0.5}>
                                    {employee?.name || 'Employee'} • Configure company, designation, effective date &amp; rules per employee
                                </Text>
                            </Box>
                        </HStack>
                    </Flex>
                </ModalHeader>
                <ModalCloseButton color="white" top={4} right={4} size="md" borderRadius="full" _hover={{ bg: 'whiteAlpha.200' }} />

                {/* Dedicated Desktop GUI Action Bar */}
                <Box
                    flexShrink={0}
                    bg="white"
                    borderBottom="1px solid"
                    borderColor="gray.200"
                    px={{ base: 3, md: 6 }}
                    py={2.5}
                    boxShadow="xs"
                >
                    <Flex justify="space-between" align="center" wrap="wrap" gap={2.5}>
                        <HStack spacing={2} display={{ base: 'none', md: 'flex' }}>
                            <Badge colorScheme="blue" variant="subtle" px={2.5} py={1} borderRadius="lg" fontSize="11px">
                                Company: {selectedCompanyName || 'UNIQUE ENGINEERING'}
                            </Badge>
                            <Badge colorScheme="purple" variant="subtle" px={2.5} py={1} borderRadius="lg" fontSize="11px">
                                Active Rules: {checkedRules.length}
                            </Badge>
                            <Badge colorScheme="green" variant="subtle" px={2.5} py={1} borderRadius="lg" fontSize="11px">
                                Fixed Header &amp; Seal ✓
                            </Badge>
                        </HStack>

                        <HStack spacing={2.5} wrap="wrap" w={{ base: 'full', md: 'auto' }} justify={{ base: 'space-between', md: 'flex-end' }}>
                            <Button
                                size="sm"
                                variant="outline"
                                colorScheme="gray"
                                borderRadius="xl"
                                leftIcon={<Icon as={FaUndo} />}
                                onClick={handleResetAllToDefault}
                            >
                                Reset Default
                            </Button>
                            <Button
                                size="sm"
                                colorScheme="green"
                                variant="solid"
                                borderRadius="xl"
                                boxShadow="sm"
                                leftIcon={<Icon as={FaFilePdf} />}
                                isLoading={isAttachingPdf}
                                loadingText="Generating..."
                                onClick={handleSaveAndAttach}
                            >
                                Generate
                            </Button>
                        </HStack>
                    </Flex>

                    {/* Mobile Edit / Preview Switcher */}
                    <HStack mt={2.5} display={{ base: 'flex', lg: 'none' }} spacing={2}>
                        <Button
                            size="xs"
                            flex={1}
                            colorScheme={mobileViewTab === 'edit' ? 'blue' : 'gray'}
                            variant={mobileViewTab === 'edit' ? 'solid' : 'outline'}
                            leftIcon={<Icon as={FaEdit} />}
                            onClick={() => setMobileViewTab('edit')}
                        >
                            Customize Rules &amp; Details
                        </Button>
                        <Button
                            size="xs"
                            flex={1}
                            colorScheme={mobileViewTab === 'preview' ? 'blue' : 'gray'}
                            variant={mobileViewTab === 'preview' ? 'solid' : 'outline'}
                            leftIcon={<Icon as={FaEye} />}
                            onClick={() => setMobileViewTab('preview')}
                        >
                            Live Letter Preview
                        </Button>
                    </HStack>
                </Box>

                <ModalBody flex={1} minH={0} p={0} bg="gray.100" overflow="hidden">
                    <SimpleGrid columns={{ base: 1, lg: 12 }} h="100%">
                        {/* LEFT PANE: Configuration & Rules */}
                        <Box
                            gridColumn={{ lg: 'span 5' }}
                            display={{ base: mobileViewTab === 'edit' ? 'block' : 'none', lg: 'block' }}
                            h="100%"
                            overflowY="auto"
                            bg="gray.50"
                            borderRight={{ lg: '1px solid' }}
                            borderColor="gray.200"
                            p={{ base: 3, md: 5 }}
                        >
                            <VStack spacing={4} align="stretch">
                                {/* 1. Company Selection */}
                                <Box p={4.5} bg="white" borderRadius="2xl" border="1px solid" borderColor="blue.200" boxShadow="sm">
                                    <HStack justify="space-between" mb={3}>
                                        <HStack spacing={2.5}>
                                            <Flex w="30px" h="30px" bg="blue.50" color="blue.600" borderRadius="lg" align="center" justify="center">
                                                <Icon as={FaBuilding} fontSize="sm" />
                                            </Flex>
                                            <Text fontSize="sm" fontWeight="800" color="blue.900" letterSpacing="0.2px">
                                                1. Company Selection
                                            </Text>
                                        </HStack>
                                        <Badge colorScheme="green" fontSize="11px" borderRadius="md" px={2.5} py={0.5}>
                                            Fixed Header &amp; Seal ✓
                                        </Badge>
                                    </HStack>
                                    <Select
                                        size="md"
                                        fontSize="sm"
                                        bg="gray.50"
                                        borderRadius="xl"
                                        fontWeight="600"
                                        _focus={{ bg: 'white', borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182ce' }}
                                        value={selectedCompanyName}
                                        onChange={(e) => setSelectedCompanyName(e.target.value)}
                                    >
                                        {companyOptions.map((c, idx) => (
                                            <option key={c._id || idx} value={c.companyName}>
                                                {c.companyName}
                                            </option>
                                        ))}
                                    </Select>
                                    <Text fontSize="xs" color="gray.500" mt={2}>
                                        Header &amp; signed seal stay fixed on every letter; selected company updates the letter body.
                                    </Text>
                                </Box>

                                {/* 2. Particulars: Designation, Effective Date, Letter Date, Salary */}
                                <Box p={4.5} bg="white" borderRadius="2xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
                                    <Text fontSize="sm" fontWeight="800" color="gray.800" mb={3.5} letterSpacing="0.2px">
                                        2. Employee, Designation &amp; Dates
                                    </Text>
                                    <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3.5}>
                                        <FormControl>
                                            <FormLabel fontSize="xs" fontWeight="700" color="gray.700" mb={1.5}>
                                                Employee Name (To / Dear)
                                            </FormLabel>
                                            <Input
                                                size="md"
                                                fontSize="sm"
                                                bg="gray.50"
                                                borderRadius="xl"
                                                _focus={{ bg: 'white', borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182ce' }}
                                                value={recipientName}
                                                onChange={(e) => setRecipientName(e.target.value)}
                                            />
                                        </FormControl>

                                        <FormControl isRequired isInvalid={isDesignationEmpty}>
                                            <FormLabel fontSize="xs" fontWeight="700" color={isDesignationEmpty ? 'red.600' : 'gray.700'} mb={1.5}>
                                                Designation (from Employee Master)
                                            </FormLabel>
                                            <Input
                                                ref={designationInputRef}
                                                size="md"
                                                fontSize="sm"
                                                bg={isDesignationEmpty ? 'red.50' : 'gray.50'}
                                                borderRadius="xl"
                                                borderColor={isDesignationEmpty ? 'red.500' : undefined}
                                                borderWidth={isDesignationEmpty ? '2px' : undefined}
                                                _hover={{ borderColor: isDesignationEmpty ? 'red.600' : undefined }}
                                                _focus={{
                                                    bg: 'white',
                                                    borderColor: isDesignationEmpty ? 'red.500' : 'blue.500',
                                                    boxShadow: isDesignationEmpty ? '0 0 0 1px #E53E3E' : '0 0 0 1px #3182ce',
                                                }}
                                                placeholder="Enter designation"
                                                value={designation}
                                                onChange={(e) => setDesignation(e.target.value)}
                                            />
                                            <FormErrorMessage fontSize="xs" fontWeight="600">
                                                Designation is required
                                            </FormErrorMessage>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="xs" fontWeight="700" color="gray.700" mb={1.5}>
                                                Monthly Salary (₹)
                                            </FormLabel>
                                            <Input
                                                size="md"
                                                fontSize="sm"
                                                type="number"
                                                bg="gray.50"
                                                borderRadius="xl"
                                                _focus={{ bg: 'white', borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182ce' }}
                                                value={salary}
                                                onChange={(e) => setSalary(e.target.value)}
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="xs" fontWeight="700" color="gray.700" mb={1.5}>
                                                Effective Date (Joining From)
                                            </FormLabel>
                                            <Input
                                                size="md"
                                                fontSize="sm"
                                                type="date"
                                                bg="gray.50"
                                                borderRadius="xl"
                                                _focus={{ bg: 'white', borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182ce' }}
                                                value={effectiveDate}
                                                onChange={(e) => setEffectiveDate(e.target.value)}
                                            />
                                        </FormControl>

                                        <FormControl gridColumn={{ sm: 'span 2' }}>
                                            <FormLabel fontSize="xs" fontWeight="700" color="gray.700" mb={1.5}>
                                                Letter Issue Date
                                            </FormLabel>
                                            <Input
                                                size="md"
                                                fontSize="sm"
                                                type="date"
                                                bg="gray.50"
                                                borderRadius="xl"
                                                _focus={{ bg: 'white', borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182ce' }}
                                                value={letterDate}
                                                onChange={(e) => setLetterDate(e.target.value)}
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                </Box>

                                {/* 3. Rules & Regulations Checkboxes (Selected move upward + reorderable + editable descriptions) */}
                                <Box>
                                    <Flex justify="space-between" align="center" mb={3} gap={2}>
                                        <Box>
                                            <Text fontSize="sm" fontWeight="800" color="gray.800" letterSpacing="0.2px">
                                                3. Rules &amp; Regulations ({checkedRules.length} Selected)
                                            </Text>
                                            <Text fontSize="xs" color="gray.500" mt={0.5}>
                                                Checked rules move upward automatically. Use arrows to reorder and edit descriptions per employee.
                                            </Text>
                                        </Box>
                                        <Button
                                            size="sm"
                                            colorScheme="blue"
                                            variant="outline"
                                            borderRadius="xl"
                                            flexShrink={0}
                                            leftIcon={<Icon as={FaPlus} />}
                                            onClick={() => setShowAddRuleForm((v) => !v)}
                                        >
                                            Add Rule
                                        </Button>
                                    </Flex>

                                    {showAddRuleForm && (
                                        <Box p={4} mb={3.5} bg="blue.50" borderRadius="2xl" border="1.5px solid" borderColor="blue.200" boxShadow="xs">
                                            <VStack spacing={3} align="stretch">
                                                <Input
                                                    size="md"
                                                    fontSize="sm"
                                                    bg="white"
                                                    borderRadius="xl"
                                                    placeholder="Custom Rule Title (e.g. Accommodation / Travel Allowance)"
                                                    value={newRuleTitle}
                                                    onChange={(e) => setNewRuleTitle(e.target.value)}
                                                />
                                                <Textarea
                                                    size="sm"
                                                    fontSize="13.5px"
                                                    lineHeight="1.55"
                                                    rows={3}
                                                    bg="white"
                                                    borderRadius="xl"
                                                    placeholder="Enter custom rule description for this employee..."
                                                    value={newRuleDescription}
                                                    onChange={(e) => setNewRuleDescription(e.target.value)}
                                                />
                                                <HStack justify="flex-end">
                                                    <Button size="sm" variant="ghost" borderRadius="xl" onClick={() => setShowAddRuleForm(false)}>
                                                        Cancel
                                                    </Button>
                                                    <Button size="sm" colorScheme="blue" borderRadius="xl" onClick={handleAddCustomRule}>
                                                        Add &amp; Select Rule
                                                    </Button>
                                                </HStack>
                                            </VStack>
                                        </Box>
                                    )}

                                    <VStack spacing={3.5} align="stretch">
                                        {checkedRules.map((rule, idx) => (
                                            <Box
                                                key={rule.id}
                                                p={4}
                                                bg="white"
                                                borderRadius="2xl"
                                                border="1.5px solid"
                                                borderColor="blue.200"
                                                boxShadow="sm"
                                                transition="all 0.15s ease"
                                                _hover={{ borderColor: 'blue.400', boxShadow: 'md' }}
                                            >
                                                <Flex justify="space-between" align="center" mb={2.5} gap={2}>
                                                    <HStack spacing={2.5} flex={1} minW={0}>
                                                        <Checkbox
                                                            size="lg"
                                                            colorScheme="blue"
                                                            isChecked={rule.enabled}
                                                            onChange={() => handleToggleRule(rule.id)}
                                                        />
                                                        <Badge colorScheme="blue" variant="solid" borderRadius="full" px={2.5} py={0.5} fontSize="xs" fontWeight="800">
                                                            #{idx + 1}
                                                        </Badge>
                                                        <Input
                                                            size="sm"
                                                            fontSize="15px"
                                                            fontWeight="700"
                                                            color="gray.800"
                                                            variant="flushed"
                                                            borderColor="gray.200"
                                                            _focus={{ borderColor: 'blue.500' }}
                                                            value={rule.title}
                                                            onChange={(e) => handleRuleTitleChange(rule.id, e.target.value)}
                                                        />
                                                    </HStack>
                                                    <HStack spacing={1} flexShrink={0}>
                                                        {!rule.isCustom && rule.isCustomDescription && (
                                                            <Tooltip label="Reset to default template text">
                                                                <IconButton
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="orange"
                                                                    borderRadius="lg"
                                                                    icon={<Icon as={FaUndo} fontSize="xs" />}
                                                                    aria-label="Reset rule description"
                                                                    onClick={() => handleResetSingleRule(rule.id)}
                                                                />
                                                            </Tooltip>
                                                        )}
                                                        <Tooltip label="Move Upward">
                                                            <IconButton
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="blue"
                                                                borderRadius="lg"
                                                                isDisabled={idx === 0}
                                                                icon={<Icon as={FaArrowUp} fontSize="xs" />}
                                                                aria-label="Move rule up"
                                                                onClick={() => handleMoveRule(rule.id, 'up')}
                                                            />
                                                        </Tooltip>
                                                        <Tooltip label="Move Downward">
                                                            <IconButton
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="blue"
                                                                borderRadius="lg"
                                                                isDisabled={idx === checkedRules.length - 1}
                                                                icon={<Icon as={FaArrowDown} fontSize="xs" />}
                                                                aria-label="Move rule down"
                                                                onClick={() => handleMoveRule(rule.id, 'down')}
                                                            />
                                                        </Tooltip>
                                                        {rule.isCustom && (
                                                            <IconButton
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="red"
                                                                borderRadius="lg"
                                                                icon={<Icon as={FaTrash} fontSize="xs" />}
                                                                aria-label="Delete custom rule"
                                                                onClick={() => handleDeleteCustomRule(rule.id)}
                                                            />
                                                        )}
                                                    </HStack>
                                                </Flex>
                                                <Textarea
                                                    size="sm"
                                                    rows={3}
                                                    p={3}
                                                    bg="gray.50"
                                                    color="gray.800"
                                                    borderColor="gray.200"
                                                    borderRadius="xl"
                                                    fontSize="13.5px"
                                                    lineHeight="1.55"
                                                    _focus={{ bg: 'white', borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182ce' }}
                                                    value={rule.description}
                                                    onChange={(e) => handleRuleDescriptionChange(rule.id, e.target.value)}
                                                />
                                            </Box>
                                        ))}

                                        {uncheckedRules.length > 0 && (
                                            <>
                                                <HStack pt={3} pb={1}>
                                                    <Divider />
                                                    <Text fontSize="xs" fontWeight="800" color="gray.500" whiteSpace="nowrap" textTransform="uppercase">
                                                        Additional Rules (Check to Include &amp; Move Upward)
                                                    </Text>
                                                    <Divider />
                                                </HStack>
                                                {uncheckedRules.map((rule) => (
                                                    <Box
                                                        key={rule.id}
                                                        p={3.5}
                                                        bg="white"
                                                        borderRadius="xl"
                                                        border="1.5px dashed"
                                                        borderColor="gray.300"
                                                        opacity={0.9}
                                                        transition="all 0.15s ease"
                                                        _hover={{ opacity: 1, borderColor: 'blue.400', bg: 'blue.50' }}
                                                    >
                                                        <Flex justify="space-between" align="center" mb={1.5}>
                                                            <Checkbox
                                                                size="md"
                                                                colorScheme="blue"
                                                                isChecked={false}
                                                                onChange={() => handleToggleRule(rule.id)}
                                                            >
                                                                <Text fontSize="sm" fontWeight="700" color="gray.800">
                                                                    {rule.title}
                                                                </Text>
                                                            </Checkbox>
                                                            {rule.isCustom && (
                                                                <IconButton
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="red"
                                                                    icon={<Icon as={FaTrash} fontSize="xs" />}
                                                                    aria-label="Delete rule"
                                                                    onClick={() => handleDeleteCustomRule(rule.id)}
                                                                />
                                                            )}
                                                        </Flex>
                                                        <Text fontSize="13px" color="gray.600" pl={7} lineHeight="1.45" noOfLines={2}>
                                                            {rule.description}
                                                        </Text>
                                                    </Box>
                                                ))}
                                            </>
                                        )}
                                    </VStack>
                                </Box>
                            </VStack>
                        </Box>

                        {/* RIGHT PANE: Live Letter Preview */}
                        <Box
                            gridColumn={{ lg: 'span 7' }}
                            display={{ base: mobileViewTab === 'preview' ? 'flex' : 'none', lg: 'flex' }}
                            flexDirection="column"
                            h="100%"
                            minH={0}
                            bg="#1E293B"
                            p={{ base: 2, md: 4 }}
                        >
                            <Flex justify="space-between" align="center" mb={2.5} px={2} flexShrink={0}>
                                <HStack spacing={2}>
                                    <Badge colorScheme="green" variant="solid" borderRadius="full" px={3} py={0.5} fontSize="10px">
                                        <HStack spacing={1}>
                                            <Icon as={FaCheckCircle} />
                                            <Text>Live A4 Document Preview</Text>
                                        </HStack>
                                    </Badge>
                                    <Text fontSize="11px" color="gray.300" fontWeight="600">
                                        {checkedRules.length} rule{checkedRules.length === 1 ? '' : 's'} active
                                    </Text>
                                </HStack>
                                <Text fontSize="11px" color="gray.400" display={{ base: 'none', sm: 'block' }}>
                                    Updates live as you type
                                </Text>
                            </Flex>

                            <Box
                                flex={1}
                                minH={0}
                                maxW="820px"
                                w="100%"
                                mx="auto"
                                bg="white"
                                borderRadius="xl"
                                boxShadow="2xl"
                                border="1px solid"
                                borderColor="gray.600"
                                overflow="hidden"
                            >
                                <iframe
                                    ref={iframeRef}
                                    title="Joining Letter Live Preview"
                                    srcDoc={previewHtml}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        border: 'none',
                                        background: '#ffffff',
                                    }}
                                />
                            </Box>
                        </Box>
                    </SimpleGrid>
                </ModalBody>
            </ModalContent>
        </Modal>
    );
};

export default JoiningLetterModal;
