import React, { useState, useEffect } from 'react';
import {
    Box, Flex, Text, Button, Heading, SimpleGrid, Badge,
    useToast, Spinner, Icon, Alert, AlertIcon, VStack, Center, Image,
    FormControl, FormLabel, Input, Divider, IconButton, Switch, HStack,
    AlertDialog, AlertDialogBody, AlertDialogFooter, AlertDialogHeader, AlertDialogContent, AlertDialogOverlay, useDisclosure
} from '@chakra-ui/react';
import { FiSmartphone, FiCheckCircle, FiXCircle, FiLoader, FiRefreshCw, FiInfo, FiMapPin, FiSave, FiTrash2, FiZap, FiSend, FiShield, FiClock, FiCalendar, FiDollarSign, FiUsers, FiRepeat } from 'react-icons/fi';
import QRCode from 'react-qr-code';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const AUTO_WA_MODULES = [
    {
        key: 'followUpCron',
        title: 'Follow-Up & Bulk Overdue Reminders',
        trigger: 'Daily Cron · 11:02 AM & 12:00 PM IST',
        recipient: 'Admins (Enquiries Read Access)',
        description: 'Sends daily Quotation, WhatsApp Log & Payment Reminder follow-ups and >=10 overdue enquiry alerts.',
        icon: FiClock,
        color: 'orange'
    },
    {
        key: 'scheduleMaster',
        title: 'Work Schedule Assignments & Cancellations',
        trigger: 'Auto on Schedule Create / Update',
        recipient: 'Operatives & Helpers',
        description: 'Sends Work Assignment details on create/edit and cancellation alerts when staff are changed.',
        icon: FiCalendar,
        color: 'blue'
    },
    {
        key: 'employeeExpense',
        title: 'Daily Expense Statements',
        trigger: 'Auto on Admin / Employee Expense Submit',
        recipient: 'Employee WhatsApp Number',
        description: 'Sends formatted expense breakdown, total spent, and remaining balance to the employee.',
        icon: FiDollarSign,
        color: 'teal'
    },
    {
        key: 'employeeMaster',
        title: 'Employee Onboarding & Status Alerts',
        trigger: 'Auto on Create / Update / Deactivate',
        recipient: 'Employee WhatsApp Number',
        description: 'Sends bank & profile verification messages on registration/update and alerts on deactivation.',
        icon: FiUsers,
        color: 'purple'
    },
    {
        key: 'employeeTransfer',
        title: 'Money Transfer Notifications',
        trigger: 'Auto on Single / Bulk Transfer',
        recipient: 'Receiver (Taker) Phone',
        description: 'Sends instant payment received confirmation when transferring balance to employees/accounts.',
        icon: FiRepeat,
        color: 'green'
    }
];

const AdminWhatsappSettings = () => {
    const { user } = useAuth();
    const toast = useToast();
    const currentUserId = String(user?._id || user?.id || user?.empId || user?.name || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');

    // Session states
    const [systemStatus, setSystemStatus] = useState({ status: 'disconnected', qr: null });
    const [adminStatus, setAdminStatus] = useState({ status: 'disconnected', qr: null });

    const [loadingSystem, setLoadingSystem] = useState(false);
    const [loadingAdmin, setLoadingAdmin] = useState(false);
    const [systemPhone, setSystemPhone] = useState('');
    const [adminPhone, setAdminPhone] = useState('');

    // Super Admin states
    const [adminsList, setAdminsList] = useState([]);
    const [adminsStatus, setAdminsStatus] = useState({});
    const [loadingAdminAction, setLoadingAdminAction] = useState({});

    // Automatic WhatsApp notification toggle states
    const [autoSettings, setAutoSettings] = useState({
        masterEnabled: true,
        followUpCron: true,
        scheduleMaster: true,
        employeeExpense: true,
        employeeMaster: true,
        employeeTransfer: true
    });
    const [loadingAutoSettings, setLoadingAutoSettings] = useState(true);
    const [savingAutoKey, setSavingAutoKey] = useState(null);

    // Geofencing boundary states (only for super admin)
    const [locationsList, setLocationsList] = useState([]);
    const [newLocName, setNewLocName] = useState('');
    const [newLocLat, setNewLocLat] = useState('');
    const [newLocLon, setNewLocLon] = useState('');
    const [newLocRadius, setNewLocRadius] = useState(200);
    const [loadingGeofence, setLoadingGeofence] = useState(false);
    const [savingGeofence, setSavingGeofence] = useState(false);

    // Delete confirmation state
    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
    const [locationToDeleteIndex, setLocationToDeleteIndex] = useState(null);
    const cancelRef = React.useRef();

    // Fetch geofence configuration (only for super admin)
    useEffect(() => {
        if (user?.isSuperAdmin) {
            const fetchGeofence = async () => {
                setLoadingGeofence(true);
                try {
                    const res = await api.get('/auth/geofence');
                    setLocationsList(res.data.locations || []);
                } catch (err) {
                    console.error("Error fetching geofence settings:", err);
                } finally {
                    setLoadingGeofence(false);
                }
            };
            fetchGeofence();
        }
    }, [user]);

    const handleSaveAllLocations = async () => {
        setSavingGeofence(true);
        try {
            const res = await api.post('/auth/geofence', { locations: locationsList });
            toast({
                title: "Locations Saved",
                description: res.data.msg || "Authorized locations saved successfully.",
                status: "success",
                duration: 4000,
                isClosable: true,
            });
        } catch (err) {
            toast({
                title: "Failed to Save",
                description: err.response?.data?.msg || err.message,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setSavingGeofence(false);
        }
    };

    const handleAddLocationLocally = () => {
        if (!newLocName.trim() || !newLocLat || !newLocLon || !newLocRadius) {
            toast({
                title: "Missing Fields",
                description: "Please enter name, latitude, longitude, and radius.",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        const newLocation = {
            id: 'loc-' + Date.now(),
            name: newLocName.trim(),
            latitude: parseFloat(newLocLat),
            longitude: parseFloat(newLocLon),
            radius: parseInt(newLocRadius)
        };

        setLocationsList(prev => [...prev, newLocation]);

        // Reset fields
        setNewLocName('');
        setNewLocLat('');
        setNewLocLon('');
        setNewLocRadius(200);

        toast({
            title: "Location Added",
            description: "Added to the list. Click 'Save All Changes' below to persist to the database.",
            status: "info",
            duration: 4000,
            isClosable: true,
        });
    };

    const handleRemoveLocationLocally = async (indexToRemove) => {
        const updatedList = locationsList.filter((_, idx) => idx !== indexToRemove);
        setLocationsList(updatedList);
        try {
            await api.post('/auth/geofence', { locations: updatedList });
            toast({
                title: "Location Deleted",
                description: "Location removed and database updated.",
                status: "success",
                duration: 3000,
                isClosable: true,
            });
        } catch (err) {
            toast({
                title: "Removed Locally",
                description: "Remember to click 'Save All Locations' to persist.",
                status: "info",
                duration: 3000,
                isClosable: true,
            });
        }
    };

    const handleFetchCurrentLocation = () => {
        if (!navigator.geolocation) {
            toast({
                title: "Not Supported",
                description: "Geolocation is not supported by your browser.",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setNewLocLat(position.coords.latitude);
                setNewLocLon(position.coords.longitude);
                toast({
                    title: "Location Captured",
                    description: "Coordinates populated.",
                    status: "success",
                    duration: 3000,
                    isClosable: true,
                });
            },
            (error) => {
                toast({
                    title: "Permission Denied",
                    description: "Please allow location access to fetch coordinates.",
                    status: "error",
                    duration: 3000,
                    isClosable: true,
                });
            },
            { enableHighAccuracy: true }
        );
    };

    // Fetch automatic WhatsApp settings
    useEffect(() => {
        const fetchAutoSettings = async () => {
            try {
                const res = await api.get('/whatsapp/auto-settings');
                if (res.data?.settings) {
                    setAutoSettings(res.data.settings);
                }
            } catch (err) {
                console.error('Error fetching auto WhatsApp settings:', err);
            } finally {
                setLoadingAutoSettings(false);
            }
        };
        fetchAutoSettings();
    }, []);

    const handleToggleAutoSetting = async (key, label) => {
        if (!user?.isAdmin && !user?.isSuperAdmin) return;
        const prevSettings = { ...autoSettings };
        const nextVal = !prevSettings[key];
        const nextSettings = { ...prevSettings, [key]: nextVal };

        setAutoSettings(nextSettings);
        setSavingAutoKey(key);
        try {
            const res = await api.put('/whatsapp/auto-settings', { [key]: nextVal });
            if (res.data?.settings) {
                setAutoSettings(res.data.settings);
            }
            toast({
                title: nextVal ? `${label} Enabled` : `${label} Paused`,
                description: key === 'masterEnabled'
                    ? (nextVal ? 'Enabled modules will now send automatic WhatsApp messages.' : 'All automatic WhatsApp messages are now paused.')
                    : (nextVal ? 'Automatic WhatsApp notifications turned ON for this module.' : 'Automatic WhatsApp notifications turned OFF for this module.'),
                status: nextVal ? 'success' : 'info',
                duration: 2500,
                isClosable: true
            });
        } catch (err) {
            setAutoSettings(prevSettings);
            toast({
                title: 'Update Failed',
                description: err.response?.data?.error || err.message,
                status: 'error',
                duration: 3500,
                isClosable: true
            });
        } finally {
            setSavingAutoKey(null);
        }
    };

    // Fetch list of all administrators (only for super admin)
    useEffect(() => {
        if (user?.isSuperAdmin) {
            const fetchAdmins = async () => {
                try {
                    const res = await api.get('/auth/admins');
                    setAdminsList(res.data || []);
                } catch (err) {
                    console.error("Error fetching admins:", err);
                }
            };
            fetchAdmins();
        }
    }, [user]);

    // Fetch initial status once, then stream updates via real-time SSE (No polling overhead)
    useEffect(() => {
        let isMounted = true;

        const fetchStatus = async () => {
            try {
                // Fetch System Default Status
                const sysRes = await api.get(`/whatsapp/status?sessionId=system_default&_t=${Date.now()}`);
                setSystemStatus(sysRes.data);

                // Fetch Personal Admin Status
                if (currentUserId) {
                    const admRes = await api.get(`/whatsapp/status?sessionId=admin_${currentUserId}&_t=${Date.now()}`);
                    setAdminStatus(admRes.data);
                }

                // If Super Admin, fetch all other admins' statuses
                if (user?.isSuperAdmin && adminsList.length > 0) {
                    const statuses = {};
                    await Promise.all(
                        adminsList.map(async (adm) => {
                            const id = String(adm._id || adm.id);
                            try {
                                const res = await api.get(`/whatsapp/status?sessionId=admin_${id}&_t=${Date.now()}`);
                                statuses[id] = res.data;
                            } catch (e) {
                                statuses[id] = { status: 'disconnected', qr: null };
                            }
                        })
                    );
                    setAdminsStatus(statuses);
                }
            } catch (err) {
                console.error("Error fetching initial WhatsApp status:", err);
            }
        };

        fetchStatus();

        // ─── POLLING FALLBACK ───────────
        const pollInterval = setInterval(() => {
            if (isMounted) fetchStatus();
        }, 3000);

        // ─── REAL-TIME SSE LISTENER ───────────
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        if (token) {
            const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';
            const eventSource = new EventSource(`${baseUrl}/api/events?token=${token}`);

            eventSource.addEventListener('whatsapp-status-changed', (e) => {
                try {
                    const data = JSON.parse(e.data);
                    const { sessionId, status, qr } = data;

                    if (sessionId === 'system_default') {
                        setSystemStatus({ status, qr });
                    } else if (sessionId === `admin_${currentUserId}`) {
                        setAdminStatus({ status, qr });
                    } else if (sessionId.startsWith('admin_')) {
                        const targetId = sessionId.replace('admin_', '');
                        setAdminsStatus(prev => ({
                            ...prev,
                            [targetId]: { status, qr }
                        }));
                    }
                } catch (err) {
                    console.error("Error parsing SSE whatsapp-status event:", err);
                }
            });

            eventSource.addEventListener('auto-whatsapp-settings-changed', (e) => {
                try {
                    const data = JSON.parse(e.data);
                    if (data?.settings) {
                        setAutoSettings(data.settings);
                    }
                } catch (err) {
                    console.error("Error parsing SSE auto-whatsapp-settings event:", err);
                }
            });
            
            // Clean up EventSource strictly on unmount
            return () => {
                isMounted = false;
                eventSource.close();
                clearInterval(pollInterval);
            };
        }

        return () => {
            isMounted = false;
            clearInterval(pollInterval);
        };
    }, [user, adminsList]);

    const handleConnect = async (sessionId, setLoader, phoneNumber = null) => {
        setLoader(true);
        // Instantly update the UI so it doesn't stay on "Disconnected"
        if (sessionId === 'system_default') {
            setSystemStatus(prev => ({ ...prev, status: 'initializing' }));
        } else {
            setAdminStatus(prev => ({ ...prev, status: 'initializing' }));
        }

        try {
            await api.post('/whatsapp/connect', { sessionId, phoneNumber });
            toast({
                title: "Initializing Connection",
                description: "Starting the WhatsApp initialization. Please wait for the QR/Pairing code.",
                status: "info",
                duration: 5000,
                isClosable: true,
            });
        } catch (err) {
            console.error(err);
            toast({
                title: "Failed to connect",
                description: err.response?.data?.msg || err.message,
                status: "error",
                duration: 5000,
            });
            // Revert on failure
            if (sessionId === 'system_default') {
                setSystemStatus(prev => ({ ...prev, status: 'disconnected' }));
            } else {
                setAdminStatus(prev => ({ ...prev, status: 'disconnected' }));
            }
        } finally {
            setLoader(false);
        }
    };

    const handleDisconnect = async (sessionId, setLoader) => {
        setLoader(true);
        try {
            await api.post('/whatsapp/disconnect', { sessionId });
            
            // Instantly update the UI so it doesn't wait for polling/SSE
            if (sessionId === 'system_default') {
                setSystemStatus({ status: 'disconnected', qr: null });
            } else {
                setAdminStatus({ status: 'disconnected', qr: null });
            }
            
            toast({
                title: "Session Disconnected",
                description: "WhatsApp session credentials have been deleted.",
                status: "success",
                duration: 4000,
                isClosable: true,
            });
        } catch (err) {
            toast({
                title: "Failed to Disconnect",
                description: err.response?.data?.error || err.message,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setLoader(false);
        }
    };

    const handleAdminActionConnect = async (adminId) => {
        setLoadingAdminAction(prev => ({ ...prev, [adminId]: true }));
        try {
            await api.post('/whatsapp/connect', { sessionId: `admin_${adminId}` });
            toast({
                title: "Session Initializing",
                description: "Starting the WhatsApp connection. Please wait for the QR code to load.",
                status: "info",
                duration: 4000,
                isClosable: true,
            });
        } catch (err) {
            toast({
                title: "Failed to Connect",
                description: err.response?.data?.error || err.message,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setLoadingAdminAction(prev => ({ ...prev, [adminId]: false }));
        }
    };

    const handleAdminActionDisconnect = async (adminId) => {
        setLoadingAdminAction(prev => ({ ...prev, [adminId]: true }));
        try {
            await api.post('/whatsapp/disconnect', { sessionId: `admin_${adminId}` });
            toast({
                title: "Session Terminated",
                description: "WhatsApp session credentials purged successfully.",
                status: "success",
                duration: 4000,
                isClosable: true,
            });
        } catch (err) {
            toast({
                title: "Failed to Disconnect",
                description: err.response?.data?.error || err.message,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setLoadingAdminAction(prev => ({ ...prev, [adminId]: false }));
        }
    };

    const renderStatusBadge = (status) => {
        switch (status) {
            case 'ready':
                return (
                    <Badge colorScheme="green" variant="solid" borderRadius="full" px={3} py={1} display="inline-flex" alignItems="center" gap={1}>
                        <Icon as={FiCheckCircle} /> Ready / Connected
                    </Badge>
                );
            case 'initializing':
                return (
                    <Badge colorScheme="blue" variant="solid" borderRadius="full" px={3} py={1} display="inline-flex" alignItems="center" gap={1.5}>
                        <Spinner size="xs" thickness="1.5px" speed="0.75s" /> Initializing
                    </Badge>
                );
            case 'qr':
                return (
                    <Badge colorScheme="purple" variant="solid" borderRadius="full" px={3} py={1} display="inline-flex" alignItems="center" gap={1}>
                        <Icon as={FiSmartphone} /> Waiting for Scan
                    </Badge>
                );
            case 'pairing_code':
                return (
                    <Badge colorScheme="orange" variant="solid" borderRadius="full" px={3} py={1} display="inline-flex" alignItems="center" gap={1}>
                        <Icon as={FiSmartphone} /> Waiting for Pairing
                    </Badge>
                );
            case 'disconnected':
            default:
                return (
                    <Badge colorScheme="red" variant="solid" borderRadius="full" px={3} py={1} display="inline-flex" alignItems="center" gap={1}>
                        <Icon as={FiXCircle} /> Disconnected
                    </Badge>
                );
        }
    };

    const renderQRSection = (sessionState, sessionId, setLoader, loadingState) => {
        if (sessionState.status === 'qr' && sessionState.qr) {
            return (
                <VStack spacing={4} mt={4} p={4} bg="white" borderRadius="xl" border="1px" borderColor="gray.100" align="center">
                    <Text fontWeight="600" fontSize="sm" color="gray.600">Scan this QR code with your phone:</Text>
                    <Box p={3} bg="white" borderRadius="lg" boxShadow="md" border="1px solid" borderColor="gray.200">
                        <QRCode value={sessionState.qr} size={250} />
                    </Box>
                    <Text fontSize="xs" color="gray.400" textAlign="center">
                        {"Open WhatsApp on your phone → Linked Devices → Link a Device"}
                    </Text>
                </VStack>
            );
        }

        if (sessionState.status === 'pairing_code' && sessionState.qr) {
            return (
                <VStack spacing={4} mt={4} p={4} bg="white" borderRadius="xl" border="1px" borderColor="gray.100" align="center">
                    <Text fontWeight="600" fontSize="sm" color="gray.600">Enter this code on your phone:</Text>
                    <Box p={4} bg="gray.50" borderRadius="lg" border="2px dashed" borderColor="gray.300">
                        <Heading size="lg" letterSpacing="widest" color="brand.600">{sessionState.qr}</Heading>
                    </Box>
                    <Text fontSize="xs" color="gray.400" textAlign="center">
                        {"Open WhatsApp → Linked Devices → Link with phone number instead"}
                    </Text>
                </VStack>
            );
        }

        if (sessionState.status === 'initializing') {
            return (
                <Center h="200px" mt={4} flexDirection="column" gap={3}>
                    <Spinner size="lg" color="brand.500" thickness="3px" />
                    <Text fontSize="sm" color="gray.500">Starting browser environment...</Text>
                </Center>
            );
        }

        return null;
    };

    return (
        <Box p={{ base: 4, md: 6 }} pb={{ base: 12, md: 16 }}>
            <Flex direction="column" gap={2} mb={6}>
                <Heading size="lg" fontWeight="800" color="gray.800">
                    WhatsApp Connection Manager
                </Heading>
                <Text color="gray.500" fontSize="sm">
                    Configure multiple WhatsApp sender accounts. Default system notifications go through the System Default line, while personal admin operations route through your connected device.
                </Text>
            </Flex>

            <Alert status="info" borderRadius="2xl" mb={6} border="1px solid" borderColor="blue.100" bg="blue.50/50">
                <AlertIcon as={FiInfo} color="blue.500" />
                <Box>
                    <Text fontWeight="bold" fontSize="sm">How Routing Works</Text>
                    <Text fontSize="xs" color="gray.600" mt={0.5}>
                        • <strong>OTPs & Security Codes</strong>: Always routed through the <strong>System Default</strong> session.<br />
                        • <strong>Quotation & Product Sharing</strong>: Routed through your <strong>Personal Admin</strong> session if connected. Otherwise, it automatically falls back to the System Default.
                    </Text>
                </Box>
            </Alert>

            {/* Automatic WhatsApp Control Panel */}
            {(() => {
                const isMasterOn = Boolean(autoSettings.masterEnabled);
                const activeModuleCount = AUTO_WA_MODULES.filter(m => Boolean(autoSettings[m.key])).length;
                const statusBadge = !isMasterOn
                    ? { colorScheme: 'red', label: 'PAUSED · ALL AUTO OFF' }
                    : activeModuleCount === AUTO_WA_MODULES.length
                        ? { colorScheme: 'green', label: `ACTIVE · ${activeModuleCount}/${AUTO_WA_MODULES.length} ON` }
                        : activeModuleCount === 0
                            ? { colorScheme: 'orange', label: `PAUSED · 0/${AUTO_WA_MODULES.length} ON` }
                            : { colorScheme: 'blue', label: `PARTIAL · ${activeModuleCount}/${AUTO_WA_MODULES.length} ON` };
                const canToggle = Boolean(user?.isAdmin || user?.isSuperAdmin);

                return (
                    <Box
                        bg="white"
                        p={6}
                        mb={6}
                        borderRadius="2xl"
                        boxShadow="sm"
                        border="1px"
                        borderColor={isMasterOn ? 'green.200' : 'red.200'}
                    >
                        <Flex
                            justify="space-between"
                            align={{ base: 'flex-start', md: 'center' }}
                            direction={{ base: 'column', md: 'row' }}
                            gap={4}
                            pb={5}
                            borderBottom="1px"
                            borderColor="gray.100"
                        >
                            <VStack align="start" spacing={1}>
                                <HStack spacing={2.5} flexWrap="wrap">
                                    <Flex w={8} h={8} borderRadius="lg" bg={isMasterOn ? 'green.50' : 'red.50'} align="center" justify="center">
                                        <Icon as={FiZap} color={isMasterOn ? 'green.500' : 'red.500'} boxSize={4} />
                                    </Flex>
                                    <Heading size="md" color="gray.800" fontWeight="800">
                                        Automatic WhatsApp Messages
                                    </Heading>
                                    <Badge colorScheme={statusBadge.colorScheme} variant="solid" borderRadius="full" px={3} py={0.5} fontSize="11px">
                                        {statusBadge.label}
                                    </Badge>
                                </HStack>
                                <Text fontSize="xs" color="gray.500">
                                    Master control for all system-triggered automatic WhatsApp alerts. Turning this OFF pauses automatic background & on-save WhatsApp messages without affecting manual Send buttons or Login OTPs.
                                </Text>
                            </VStack>

                            <HStack
                                spacing={3}
                                px={4}
                                py={2.5}
                                borderRadius="xl"
                                bg={isMasterOn ? 'green.50' : 'gray.100'}
                                border="1px solid"
                                borderColor={isMasterOn ? 'green.200' : 'gray.200'}
                                flexShrink={0}
                            >
                                <Text fontSize="sm" fontWeight="700" color={isMasterOn ? 'green.700' : 'gray.600'}>
                                    {isMasterOn ? 'Auto-Send ON' : 'Auto-Send OFF'}
                                </Text>
                                {loadingAutoSettings ? (
                                    <Spinner size="sm" color="green.500" />
                                ) : (
                                    <Switch
                                        size="lg"
                                        colorScheme="green"
                                        isChecked={isMasterOn}
                                        isDisabled={!canToggle || savingAutoKey === 'masterEnabled'}
                                        onChange={() => handleToggleAutoSetting('masterEnabled', 'Master Auto WhatsApp')}
                                    />
                                )}
                            </HStack>
                        </Flex>

                        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={4} mt={5} opacity={isMasterOn ? 1 : 0.65} transition="opacity 0.2s">
                            {AUTO_WA_MODULES.map((mod) => {
                                const modEnabled = Boolean(autoSettings[mod.key]);
                                const effectiveOn = isMasterOn && modEnabled;
                                return (
                                    <Box
                                        key={mod.key}
                                        p={4}
                                        borderRadius="xl"
                                        border="1px solid"
                                        borderColor={effectiveOn ? `${mod.color}.200` : 'gray.200'}
                                        bg={effectiveOn ? `${mod.color}.50` : 'gray.50'}
                                        display="flex"
                                        flexDirection="column"
                                        justifyContent="space-between"
                                        gap={3}
                                    >
                                        <Box>
                                            <Flex justify="space-between" align="start" gap={2} mb={2}>
                                                <HStack spacing={2} align="start">
                                                    <Flex
                                                        w={7}
                                                        h={7}
                                                        borderRadius="lg"
                                                        bg="white"
                                                        border="1px solid"
                                                        borderColor="gray.200"
                                                        align="center"
                                                        justify="center"
                                                        flexShrink={0}
                                                    >
                                                        <Icon as={mod.icon} color={`${mod.color}.500`} boxSize={3.5} />
                                                    </Flex>
                                                    <Box>
                                                        <Text fontSize="sm" fontWeight="700" color="gray.800" lineHeight="short">
                                                            {mod.title}
                                                        </Text>
                                                        <Text fontSize="11px" fontWeight="600" color={`${mod.color}.600`} mt={0.5}>
                                                            {mod.trigger}
                                                        </Text>
                                                    </Box>
                                                </HStack>
                                                <Switch
                                                    size="md"
                                                    colorScheme="green"
                                                    isChecked={effectiveOn}
                                                    isDisabled={!canToggle || !isMasterOn || loadingAutoSettings || savingAutoKey === mod.key}
                                                    onChange={() => handleToggleAutoSetting(mod.key, mod.title)}
                                                />
                                            </Flex>
                                            <Text fontSize="xs" color="gray.600" lineHeight="tall">
                                                {mod.description}
                                            </Text>
                                        </Box>

                                        <Flex justify="space-between" align="center" pt={2} borderTop="1px solid" borderColor="blackAlpha.100">
                                            <Text fontSize="11px" color="gray.500" fontWeight="600">
                                                To: {mod.recipient}
                                            </Text>
                                            <Badge colorScheme={effectiveOn ? 'green' : 'gray'} variant="subtle" fontSize="10px" borderRadius="full" px={2}>
                                                {!isMasterOn ? 'Master OFF' : modEnabled ? 'Auto Active' : 'Disabled'}
                                            </Badge>
                                        </Flex>
                                    </Box>
                                );
                            })}
                        </SimpleGrid>

                        <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4} mt={5} pt={4} borderTop="1px" borderColor="gray.100">
                            <Flex p={3.5} borderRadius="xl" bg="blue.50" border="1px solid" borderColor="blue.100" align="start" gap={3}>
                                <Icon as={FiShield} color="blue.500" boxSize={4} mt={0.5} flexShrink={0} />
                                <Box>
                                    <Text fontSize="xs" fontWeight="700" color="blue.800">
                                        Security & Login OTPs (Always Active)
                                    </Text>
                                    <Text fontSize="11px" color="blue.700" mt={0.5}>
                                        Client Login OTP, Admin Login OTP, Admin Mobile Verification OTP, and Employee Login OTP always remain active so users never get locked out.
                                    </Text>
                                </Box>
                            </Flex>

                            <Flex p={3.5} borderRadius="xl" bg="purple.50" border="1px solid" borderColor="purple.100" align="start" gap={3}>
                                <Icon as={FiSend} color="purple.500" boxSize={4} mt={0.5} flexShrink={0} />
                                <Box>
                                    <Text fontSize="xs" fontWeight="700" color="purple.800">
                                        Manual WhatsApp Channels (On-Demand Button Clicks)
                                    </Text>
                                    <Text fontSize="11px" color="purple.700" mt={0.5}>
                                        Outbound Quotations, Single & Bulk Products Share, Invoice Payment Reminders, Company Docs Widget/Master, and Catalog Share are always manual and remain enabled.
                                    </Text>
                                </Box>
                            </Flex>
                        </SimpleGrid>
                    </Box>
                );
            })()}

            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                {/* System Default WhatsApp */}
                <Box
                    bg="white"
                    p={6}
                    borderRadius="2xl"
                    boxShadow="sm"
                    border="1px"
                    borderColor="gray.200"
                    h="full"
                    display="flex"
                    flexDirection="column"
                    justifyContent="space-between"
                >
                    <Box>
                        <Flex justify="space-between" align="center" mb={4}>
                            <Text fontWeight="800" fontSize="sm" letterSpacing="wider" color="gray.400">
                                SYSTEM DEFAULT (FALLBACK & OTPS)
                            </Text>
                            {renderStatusBadge(systemStatus.status)}
                        </Flex>

                        <Heading size="md" color="gray.700" mb={2}>
                            General System Sender
                        </Heading>
                        <Text fontSize="sm" color="gray.500">
                            This line sends all automated OTPs, employee verification codes, and general system updates. Ensure this remains connected at all times.
                        </Text>

                        {renderQRSection(systemStatus, 'system_default', setLoadingSystem, loadingSystem)}
                    </Box>

                    <Flex gap={3} mt={6} pt={6} borderTop="1px" borderColor="gray.100" direction="column">
                        {systemStatus.status === 'disconnected' ? (
                            <>
                                <FormControl>
                                    <FormLabel fontSize="xs" color="gray.500" mb={1}>Link with Phone Number (Optional)</FormLabel>
                                    <Input 
                                        size="sm" 
                                        placeholder="e.g. 919876543210" 
                                        value={systemPhone} 
                                        onChange={(e) => setSystemPhone(e.target.value)} 
                                    />
                                </FormControl>
                                <Button
                                    colorScheme="brand"
                                    onClick={() => handleConnect('system_default', setLoadingSystem, systemPhone)}
                                    isLoading={loadingSystem}
                                    w="full"
                                    leftIcon={<Icon as={FiRefreshCw} />}
                                    isDisabled={!user?.isSuperAdmin}
                                >
                                    Connect WhatsApp
                                </Button>
                            </>
                        ) : (
                            <Button
                                colorScheme="red"
                                variant="outline"
                                onClick={() => handleDisconnect('system_default', setLoadingSystem)}
                                isLoading={loadingSystem}
                                w="full"
                                leftIcon={<Icon as={FiXCircle} />}
                                isDisabled={!user?.isSuperAdmin}
                            >
                                Disconnect Session
                            </Button>
                        )}
                    </Flex>
                </Box>

                {/* Personal Admin WhatsApp */}
                <Box
                    bg="white"
                    p={6}
                    borderRadius="2xl"
                    boxShadow="sm"
                    border="1px"
                    borderColor="gray.200"
                    h="full"
                    display="flex"
                    flexDirection="column"
                    justifyContent="space-between"
                >
                    <Box>
                        <Flex justify="space-between" align="center" mb={4}>
                            <Text fontWeight="800" fontSize="sm" letterSpacing="wider" color="gray.400">
                                MY PERSONAL ACCOUNT
                            </Text>
                            {renderStatusBadge(adminStatus.status)}
                        </Flex>

                        <Heading size="md" color="gray.700" mb={2}>
                            {user?.name || 'Administrator'}
                        </Heading>
                        <Text fontSize="sm" color="gray.500">
                            Link your personal or business WhatsApp to send quotations and share product brochures directly from your own number when logged in.
                        </Text>

                        {currentUserId && renderQRSection(adminStatus, `admin_${currentUserId}`, setLoadingAdmin, loadingAdmin)}
                    </Box>

                    <Flex gap={3} mt={6} pt={6} borderTop="1px" borderColor="gray.100" direction="column">
                        {adminStatus.status === 'disconnected' ? (
                            <>
                                <FormControl>
                                    <FormLabel fontSize="xs" color="gray.500" mb={1}>Link with Phone Number (Optional)</FormLabel>
                                    <Input 
                                        size="sm" 
                                        placeholder="e.g. 919876543210" 
                                        value={adminPhone} 
                                        onChange={(e) => setAdminPhone(e.target.value)} 
                                    />
                                </FormControl>
                                <Button
                                    colorScheme="purple"
                                    onClick={() => handleConnect(`admin_${currentUserId}`, setLoadingAdmin, adminPhone)}
                                    isLoading={loadingAdmin}
                                    w="full"
                                    leftIcon={<Icon as={FiRefreshCw} />}
                                    isDisabled={!currentUserId}
                                >
                                    Connect My WhatsApp
                                </Button>
                            </>
                        ) : (
                            <Button
                                colorScheme="red"
                                variant="outline"
                                onClick={() => handleDisconnect(`admin_${currentUserId}`, setLoadingAdmin)}
                                isLoading={loadingAdmin}
                                w="full"
                                leftIcon={<Icon as={FiXCircle} />}
                                isDisabled={!currentUserId}
                            >
                                Disconnect My Account
                            </Button>
                        )}
                    </Flex>
                </Box>
            </SimpleGrid>

            {/* Geofencing Boundary Settings (Super Admin Only) */}
            {user?.isSuperAdmin && (
                <Box mt={10} bg="white" p={6} borderRadius="2xl" boxShadow="sm" border="1px" borderColor="gray.200">
                    <Flex justify="space-between" align="center" direction={{ base: 'column', sm: 'row' }} gap={4} mb={6}>
                        <VStack align="start" spacing={1}>
                            <Heading size="md" color="gray.800" fontWeight="bold" display="flex" alignItems="center" gap={2}>
                                <Icon as={FiMapPin} color="brand.500" /> Geofencing Settings (Multiple Locations)
                            </Heading>
                            <Text color="gray.500" fontSize="sm">
                                Configure and manage multiple office and site locations where non-superadmin users are allowed to log in.
                            </Text>
                        </VStack>
                    </Flex>

                    {loadingGeofence ? (
                        <Center py={8}>
                            <Spinner color="brand.500" thickness="3px" size="xl" />
                        </Center>
                    ) : (
                        <Box>
                            {/* Current Locations List */}
                            {locationsList.length === 0 ? (
                                <Alert status="warning" borderRadius="xl" mb={6}>
                                    <AlertIcon />
                                    No authorized locations configured. All non-superadmin check-ins will fail.
                                </Alert>
                            ) : (
                                <VStack align="stretch" spacing={3} mb={8}>
                                    <Text fontWeight="800" fontSize="xs" letterSpacing="wider" color="gray.400" textTransform="uppercase">
                                        Active Authorized Locations
                                    </Text>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                        {locationsList.map((loc, idx) => (
                                            <Flex
                                                key={loc.id || loc._id || idx}
                                                align="center"
                                                justify="space-between"
                                                p={4}
                                                bg="gray.50/80"
                                                borderRadius="2xl"
                                                border="1px"
                                                borderColor="gray.200"
                                            >
                                                <VStack align="start" spacing={1}>
                                                    <Text fontWeight="800" color="gray.800" fontSize="sm">
                                                        {loc.name}
                                                    </Text>
                                                    <Text fontSize="xs" color="gray.500" fontWeight="600">
                                                        Coords: {parseFloat(loc.latitude).toFixed(6)}, {parseFloat(loc.longitude).toFixed(6)}
                                                    </Text>
                                                    <Badge colorScheme="brand" variant="subtle" borderRadius="md" px={2} py={0.5} fontSize="10px">
                                                        Radius: {loc.radius} meters
                                                    </Badge>
                                                </VStack>
                                                <IconButton
                                                    size="sm"
                                                    colorScheme="red"
                                                    variant="ghost"
                                                    icon={<FiTrash2 />}
                                                    onClick={() => {
                                                        setLocationToDeleteIndex(idx);
                                                        onDeleteOpen();
                                                    }}
                                                    aria-label="Delete location"
                                                    borderRadius="xl"
                                                />
                                            </Flex>
                                        ))}
                                    </SimpleGrid>
                                </VStack>
                            )}

                            <Divider my={6} />

                            {/* Add Location Form */}
                            <VStack align="stretch" spacing={4} mb={6}>
                                <Text fontWeight="800" fontSize="xs" letterSpacing="wider" color="gray.400" textTransform="uppercase">
                                    Add New Office / Site Location
                                </Text>
                                <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} align="end">
                                    <FormControl isRequired>
                                        <FormLabel fontSize="xs" fontWeight="700" color="gray.600">Location Name</FormLabel>
                                        <Input
                                            type="text"
                                            placeholder="e.g. Rajkot Head Office"
                                            value={newLocName}
                                            onChange={(e) => setNewLocName(e.target.value)}
                                            borderRadius="xl"
                                            borderColor="gray.200"
                                            _focus={{ borderColor: 'brand.500', boxShadow: '0 0 0 1px #3182ce' }}
                                        />
                                    </FormControl>

                                    <FormControl isRequired>
                                        <FormLabel fontSize="xs" fontWeight="700" color="gray.600">Latitude</FormLabel>
                                        <Input
                                            type="number"
                                            step="any"
                                            placeholder="e.g. 22.302368"
                                            value={newLocLat}
                                            onChange={(e) => setNewLocLat(e.target.value)}
                                            borderRadius="xl"
                                            borderColor="gray.200"
                                            _focus={{ borderColor: 'brand.500', boxShadow: '0 0 0 1px #3182ce' }}
                                        />
                                    </FormControl>

                                    <FormControl isRequired>
                                        <FormLabel fontSize="xs" fontWeight="700" color="gray.600">Longitude</FormLabel>
                                        <Input
                                            type="number"
                                            step="any"
                                            placeholder="e.g. 70.828682"
                                            value={newLocLon}
                                            onChange={(e) => setNewLocLon(e.target.value)}
                                            borderRadius="xl"
                                            borderColor="gray.200"
                                            _focus={{ borderColor: 'brand.500', boxShadow: '0 0 0 1px #3182ce' }}
                                        />
                                    </FormControl>

                                    <FormControl isRequired>
                                        <FormLabel fontSize="xs" fontWeight="700" color="gray.600">Allowed Radius (Meters)</FormLabel>
                                        <Input
                                            type="number"
                                            placeholder="e.g. 200"
                                            value={newLocRadius}
                                            onChange={(e) => setNewLocRadius(parseInt(e.target.value) || 0)}
                                            borderRadius="xl"
                                            borderColor="gray.200"
                                            _focus={{ borderColor: 'brand.500', boxShadow: '0 0 0 1px #3182ce' }}
                                        />
                                    </FormControl>
                                </SimpleGrid>

                                <Flex gap={3} justify="space-between" mt={2}>
                                    <Button
                                        leftIcon={<Icon as={FiMapPin} />}
                                        size="sm"
                                        colorScheme="purple"
                                        variant="outline"
                                        onClick={handleFetchCurrentLocation}
                                        borderRadius="xl"
                                    >
                                        Detect My Coordinates
                                    </Button>
                                    <Button
                                        colorScheme="purple"
                                        onClick={handleAddLocationLocally}
                                        borderRadius="xl"
                                        px={6}
                                    >
                                        Add Location
                                    </Button>
                                </Flex>
                            </VStack>

                            <Divider my={6} />

                            <Flex justify="flex-end">
                                <Button
                                    onClick={handleSaveAllLocations}
                                    colorScheme="brand"
                                    isLoading={savingGeofence}
                                    leftIcon={<Icon as={FiSave} />}
                                    px={8}
                                    borderRadius="xl"
                                    size="lg"
                                    shadow="md"
                                >
                                    Save All Changes
                                </Button>
                            </Flex>
                        </Box>
                    )}
                </Box>
            )}

            {/* Super Admin Control Section */}
            {user?.isSuperAdmin && adminsList.length > 0 && (
                <Box mt={10} bg="white" p={6} borderRadius="2xl" boxShadow="sm" border="1px" borderColor="gray.200">
                    <Flex direction="column" gap={1} mb={6}>
                        <Heading size="md" color="gray.800" fontWeight="bold">
                            All Administrators Connection Status (Super Admin Control Panel)
                        </Heading>
                        <Text color="gray.500" fontSize="xs">
                            Monitor and manage WhatsApp sessions for all administrative users across the system. You can view scanner QR codes and control connections.
                        </Text>
                    </Flex>

                    <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing={4}>
                        {adminsList
                            .filter((adm) => {
                                const isSameId = String(adm._id || adm.id) === String(user?.id || user?._id);
                                const isSameEmail = Boolean(adm.email && user?.email && adm.email === user.email);
                                return !isSameId && !isSameEmail;
                            })
                            .map((adm) => {
                                const id = String(adm._id || adm.id);
                            const statusObj = adminsStatus[id] || { status: 'disconnected', qr: null };
                            const isLoading = loadingAdminAction[id] || false;

                            return (
                                <Box
                                    key={id}
                                    p={5}
                                    borderRadius="2xl"
                                    border="1px"
                                    borderColor="gray.200"
                                    bg="gray.50/40"
                                    display="flex"
                                    flexDirection="column"
                                    justifyContent="space-between"
                                >
                                    <Box>
                                        <VStack align="start" spacing={3} mb={4} w="full">
                                            <Box>
                                                {renderStatusBadge(statusObj.status)}
                                            </Box>
                                            <VStack align="start" spacing={0.5} w="full">
                                                <Text fontWeight="800" color="gray.700" fontSize="sm" isTruncated maxW="100%">
                                                    {adm.name}
                                                </Text>
                                                <Text fontSize="xs" color="gray.500" isTruncated maxW="100%">
                                                    {adm.email}
                                                </Text>
                                                <Text fontSize="xs" color="gray.500">
                                                    {adm.phone}
                                                </Text>
                                            </VStack>
                                        </VStack>

                                        {renderQRSection(statusObj, `admin_${id}`, (val) => {}, false)}
                                    </Box>

                                    <Flex gap={2} mt={6} pt={4} borderTop="1px" borderColor="gray.200">
                                        {statusObj.status === 'disconnected' ? (
                                            <Button
                                                size="sm"
                                                colorScheme="purple"
                                                w="full"
                                                onClick={() => handleAdminActionConnect(id)}
                                                isLoading={isLoading}
                                                leftIcon={<Icon as={FiRefreshCw} />}
                                            >
                                                Start Connection
                                            </Button>
                                        ) : (
                                            <Button
                                                size="sm"
                                                colorScheme="red"
                                                variant="outline"
                                                w="full"
                                                onClick={() => handleAdminActionDisconnect(id)}
                                                isLoading={isLoading}
                                                leftIcon={<Icon as={FiXCircle} />}
                                            >
                                                {statusObj.status === 'ready' ? 'Disconnect' : 'Cancel / Reset'}
                                            </Button>
                                        )}
                                    </Flex>
                                </Box>
                            );
                        })}
                    </SimpleGrid>
                </Box>
            )}

            {/* Delete Location Confirmation Popup */}
            <AlertDialog
                isOpen={isDeleteOpen}
                leastDestructiveRef={cancelRef}
                onClose={onDeleteClose}
                isCentered
            >
                <AlertDialogOverlay>
                    <AlertDialogContent borderRadius="2xl">
                        <AlertDialogHeader fontSize="lg" fontWeight="bold" color="red.600">
                            Delete Geofence Location
                        </AlertDialogHeader>

                        <AlertDialogBody color="gray.600">
                            Are you sure you want to delete the location{' '}
                            <Text as="span" fontWeight="bold" color="gray.800">
                                {locationToDeleteIndex !== null && locationsList[locationToDeleteIndex]?.name}
                            </Text>
                            ? This location will be removed and changes will be saved to the database immediately.
                        </AlertDialogBody>

                        <AlertDialogFooter>
                            <Button ref={cancelRef} onClick={onDeleteClose} borderRadius="xl">
                                Cancel
                            </Button>
                            <Button
                                colorScheme="red"
                                onClick={() => {
                                    if (locationToDeleteIndex !== null) {
                                        handleRemoveLocationLocally(locationToDeleteIndex);
                                    }
                                    onDeleteClose();
                                }}
                                ml={3}
                                borderRadius="xl"
                            >
                                Delete
                            </Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialogOverlay>
            </AlertDialog>
        </Box>
    );
};

export default AdminWhatsappSettings;
