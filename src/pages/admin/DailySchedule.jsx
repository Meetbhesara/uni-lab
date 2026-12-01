import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    Box, Flex, Heading, Text, Button, Input, Select, HStack, VStack,
    Table, Thead, Tbody, Tr, Th, Td, TableContainer, Spinner, useToast, Badge, Textarea
} from '@chakra-ui/react';
import { FiChevronLeft, FiChevronRight, FiSave, FiDownload } from 'react-icons/fi';
import * as XLSX from 'xlsx';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

export const DAILY_TIME_SLOTS = [
    '08:00 AM', '08:30 AM',
    '09:00 AM', '09:30 AM',
    '10:00 AM', '10:30 AM',
    '11:00 AM', '11:30 AM',
    '12:00 PM', '12:30 PM',
    '01:00 PM', '01:30 PM',
    '02:00 PM', '02:30 PM',
    '03:00 PM', '03:30 PM',
    '04:00 PM', '04:30 PM',
    '05:00 PM', '05:30 PM',
    '06:00 PM', '06:30 PM',
    '07:00 PM', '07:30 PM',
    '08:00 PM',
];

const getTodayDateStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const shiftDateStr = (dateStr, deltaDays) => {
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return getTodayDateStr();
    d.setDate(d.getDate() + deltaDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const createBlankSlots = () =>
    DAILY_TIME_SLOTS.map((time) => ({ time, tasks: '', notes: '' }));

// Auto-resizing multiline cell input so vertical newlines & wrapped lines expand downward cleanly
const VerticalCellTextarea = ({ value, onChange, isReadOnly, placeholder }) => {
    const ref = useRef(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
    }, [value]);

    return (
        <Textarea
            ref={ref}
            rows={1}
            size="sm"
            variant="unstyled"
            px={2.5}
            py={1.5}
            fontSize="sm"
            lineHeight="1.45"
            minH="32px"
            w="100%"
            resize="none"
            overflow="hidden"
            whiteSpace="pre-wrap"
            wordBreak="break-word"
            sx={{ overflowWrap: 'anywhere' }}
            isReadOnly={isReadOnly}
            bg={isReadOnly ? 'gray.50' : 'transparent'}
            color={isReadOnly ? 'gray.500' : 'gray.800'}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
        />
    );
};

const DailySchedule = () => {
    const { user } = useAuth();
    const toast = useToast();

    const isSuperAdmin = Boolean(user?.isSuperAdmin);
    const canWrite = isSuperAdmin || user?.permissions?.dailySchedule?.write !== false;

    const [selectedDate, setSelectedDate] = useState(getTodayDateStr);
    const [serverToday, setServerToday] = useState(getTodayDateStr);
    const [adminsList, setAdminsList] = useState([]);
    const [selectedAdminId, setSelectedAdminId] = useState(''); // '' -> current user, 'all' -> superadmin overview

    const [slots, setSlots] = useState(createBlankSlots);
    const [allAdminSchedules, setAllAdminSchedules] = useState([]);
    const [viewMode, setViewMode] = useState('single'); // 'single' | 'all'
    const [isCarriedForward, setIsCarriedForward] = useState(false);
    const [carriedFromDate, setCarriedFromDate] = useState(null);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Notes are editable ONLY for today or past dates (<= today)
    const canEditNotes = canWrite && selectedDate <= serverToday;

    // Default selectedAdminId to current user once user loads
    useEffect(() => {
        if (user?._id && !selectedAdminId) {
            setSelectedAdminId(user._id);
        }
    }, [user?._id, selectedAdminId]);

    // Superadmin: load list of admin users once
    useEffect(() => {
        if (!isSuperAdmin) return;
        const loadAdmins = async () => {
            try {
                const res = await api.get('/daily-schedule/admins');
                if (res.data?.success) {
                    setAdminsList(res.data.data || []);
                }
            } catch (err) {
                console.error('Failed to fetch admin users for daily schedule:', err);
            }
        };
        loadAdmins();
    }, [isSuperAdmin]);

    const fetchSchedule = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        try {
            const params = new URLSearchParams({ date: selectedDate });
            if (isSuperAdmin && selectedAdminId) {
                params.set('adminUserId', selectedAdminId);
            }
            const res = await api.get(`/daily-schedule?${params.toString()}`);
            if (res.data?.success) {
                if (res.data.serverToday) {
                    setServerToday(res.data.serverToday);
                }
                if (res.data.mode === 'all') {
                    setViewMode('all');
                    setAllAdminSchedules(res.data.data || []);
                } else {
                    setViewMode('single');
                    setSlots(
                        Array.isArray(res.data.slots) && res.data.slots.length > 0
                            ? res.data.slots
                            : createBlankSlots()
                    );
                    setIsCarriedForward(Boolean(res.data.isCarriedForward));
                    setCarriedFromDate(res.data.carriedFromDate || null);
                    setHasUnsavedChanges(false);
                }
            }
        } catch (err) {
            toast({
                title: 'Failed to load daily schedule',
                description: err.response?.data?.message || err.message,
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    }, [user, selectedDate, isSuperAdmin, selectedAdminId, toast]);

    useEffect(() => {
        if (selectedAdminId || !isSuperAdmin) {
            fetchSchedule();
        }
    }, [fetchSchedule, selectedAdminId, isSuperAdmin]);

    const handleSlotChange = (index, field, value) => {
        if (field === 'notes' && !canEditNotes) return;
        setSlots((prev) =>
            prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
        );
        setHasUnsavedChanges(true);
    };

    const handleSave = async () => {
        if (!canWrite) return;
        setSaving(true);
        try {
            const payload = {
                date: selectedDate,
                slots,
            };
            if (isSuperAdmin && selectedAdminId && selectedAdminId !== 'all') {
                payload.adminUserId = selectedAdminId;
            }
            const res = await api.put('/daily-schedule', payload);
            if (res.data?.success) {
                setSlots(res.data.slots || slots);
                if (res.data.serverToday) setServerToday(res.data.serverToday);
                setIsCarriedForward(false);
                setCarriedFromDate(null);
                setHasUnsavedChanges(false);
                toast({
                    title: 'Saved',
                    description: `Daily schedule saved for ${selectedDate}`,
                    status: 'success',
                    duration: 2500,
                    isClosable: true,
                });
            }
        } catch (err) {
            toast({
                title: 'Save failed',
                description: err.response?.data?.message || err.message,
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setSaving(false);
        }
    };

    const handleExportExcel = () => {
        const selectedAdminObj = adminsList.find((a) => a._id === selectedAdminId);
        const ownerName = selectedAdminObj?.name || user?.name || 'Admin';

        if (viewMode === 'all') {
            const aoa = [
                [`DAILY SCHEDULE - ALL ADMIN USERS (${selectedDate})`],
                [],
                ['ADMIN USER', 'TIME', 'TASKS / ACTIVITY', 'NOTES'],
            ];
            allAdminSchedules.forEach((entry) => {
                const adminName = entry.adminUser?.name || 'Admin';
                (entry.slots || []).forEach((s) => {
                    if (s.tasks || s.notes) {
                        aoa.push([adminName, s.time, s.tasks || '', s.notes || '']);
                    }
                });
            });
            const ws = XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = [{ wch: 22 }, { wch: 14 }, { wch: 45 }, { wch: 35 }];
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Daily Schedule');
            XLSX.writeFile(wb, `Daily_Schedule_All_Admins_${selectedDate}.xlsx`);
            return;
        }

        const aoa = [
            [`DAILY SCHEDULE - ${ownerName} (${selectedDate})`],
            [],
            ['TIME', 'TASKS / ACTIVITY', 'NOTES'],
            ...slots.map((s) => [s.time, s.tasks || '', s.notes || '']),
        ];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = [{ wch: 14 }, { wch: 48 }, { wch: 36 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Daily Schedule');
        const safeName = ownerName.replace(/[^a-z0-9]+/gi, '_');
        XLSX.writeFile(wb, `Daily_Schedule_${safeName}_${selectedDate}.xlsx`);
    };

    const activeAdminName =
        adminsList.find((a) => a._id === selectedAdminId)?.name || user?.name || 'Admin';

    return (
        <Box bg="white" border="1px solid" borderColor="gray.200" borderRadius="md" p={{ base: 3, md: 5 }}>
            {/* Header & Controls */}
            <Flex
                justify="space-between"
                align={{ base: 'stretch', md: 'center' }}
                direction={{ base: 'column', md: 'row' }}
                gap={3}
                pb={3}
                mb={3}
                borderBottom="1px solid"
                borderColor="gray.200"
            >
                <Box>
                    <Heading size="md" color="gray.800">
                        Daily Schedule
                    </Heading>
                    <Text fontSize="xs" color="gray.600" mt={0.5}>
                        {viewMode === 'all'
                            ? `Viewing all admin users for ${selectedDate}`
                            : `${activeAdminName} • 8:00 AM to 8:00 PM`}
                    </Text>
                </Box>

                <Flex gap={2} wrap="wrap" align="center">
                    {/* Date Picker + Prev / Today / Next */}
                    <HStack spacing={1}>
                        <Button
                            size="sm"
                            variant="outline"
                            px={2}
                            onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                            aria-label="Previous day"
                        >
                            <FiChevronLeft />
                        </Button>
                        <Input
                            size="sm"
                            type="date"
                            w="145px"
                            value={selectedDate}
                            onChange={(e) => {
                                if (e.target.value) setSelectedDate(e.target.value);
                            }}
                        />
                        <Button
                            size="sm"
                            variant="outline"
                            px={2}
                            onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
                            aria-label="Next day"
                        >
                            <FiChevronRight />
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedDate(serverToday || getTodayDateStr())}
                        >
                            Today
                        </Button>
                    </HStack>

                    {/* Superadmin: Admin User Selector */}
                    {isSuperAdmin && (
                        <Select
                            size="sm"
                            w={{ base: 'full', sm: '210px' }}
                            value={selectedAdminId}
                            onChange={(e) => setSelectedAdminId(e.target.value)}
                        >
                            <option value="all">All Admin Users</option>
                            {adminsList.map((adm) => (
                                <option key={adm._id} value={adm._id}>
                                    {adm.name} {adm.isSuperAdmin ? '(Superadmin)' : ''}
                                </option>
                            ))}
                        </Select>
                    )}

                    <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<FiDownload />}
                        onClick={handleExportExcel}
                    >
                        Excel
                    </Button>

                    {viewMode === 'single' && canWrite && (
                        <Button
                            size="sm"
                            colorScheme="blue"
                            leftIcon={<FiSave />}
                            isLoading={saving}
                            loadingText="Saving..."
                            onClick={handleSave}
                        >
                            Save
                        </Button>
                    )}
                </Flex>
            </Flex>

            {/* Carry-forward / Notes lock status note */}
            {viewMode === 'single' && !loading && (
                <Flex justify="space-between" align="center" mb={3} wrap="wrap" gap={2}>
                    <Text fontSize="xs" color={isCarriedForward ? 'orange.700' : 'gray.600'}>
                        {isCarriedForward
                            ? `Carried forward tasks from ${carriedFromDate} (notes reset to empty).`
                            : `Schedule date: ${selectedDate}`}
                        {!canEditNotes && canWrite ? ` • Notes editable only for today or past dates (≤ ${serverToday}).` : ''}
                    </Text>
                    {hasUnsavedChanges && (
                        <Text fontSize="xs" fontWeight="bold" color="orange.600">
                            Unsaved changes
                        </Text>
                    )}
                </Flex>
            )}

            {/* Content */}
            {loading ? (
                <Flex justify="center" py={10}>
                    <Spinner size="md" color="blue.500" />
                </Flex>
            ) : viewMode === 'all' ? (
                <VStack spacing={5} align="stretch">
                    {allAdminSchedules.length === 0 ? (
                        <Text fontSize="sm" color="gray.500" py={6} textAlign="center">
                            No admin users found.
                        </Text>
                    ) : (
                        allAdminSchedules.map((item) => {
                            const filledSlots = (item.slots || []).filter(
                                (s) => (s.tasks && s.tasks.trim()) || (s.notes && s.notes.trim())
                            );
                            return (
                                <Box
                                    key={item.adminUser?._id}
                                    border="1px solid"
                                    borderColor="gray.300"
                                    borderRadius="md"
                                    overflow="hidden"
                                >
                                    <Flex
                                        bg="gray.50"
                                        px={3}
                                        py={2}
                                        justify="space-between"
                                        align="center"
                                        borderBottom="1px solid"
                                        borderColor="gray.300"
                                        wrap="wrap"
                                        gap={2}
                                    >
                                        <HStack spacing={2}>
                                            <Text fontSize="sm" fontWeight="bold" color="gray.800">
                                                {item.adminUser?.name || 'Admin'}
                                            </Text>
                                            {item.adminUser?.isSuperAdmin && (
                                                <Badge colorScheme="purple" fontSize="10px">
                                                    Superadmin
                                                </Badge>
                                            )}
                                            <Text fontSize="xs" color="gray.500">
                                                {item.isCarriedForward
                                                    ? `(Carried from ${item.carriedFromDate})`
                                                    : item.updatedAt
                                                    ? `(Updated for ${selectedDate})`
                                                    : '(Empty)'}
                                            </Text>
                                        </HStack>
                                        <Button
                                            size="xs"
                                            variant="outline"
                                            colorScheme="blue"
                                            onClick={() => setSelectedAdminId(item.adminUser?._id)}
                                        >
                                            Open / Edit
                                        </Button>
                                    </Flex>

                                    {filledSlots.length === 0 ? (
                                        <Text fontSize="xs" color="gray.500" p={3}>
                                            No tasks scheduled for {selectedDate}.
                                        </Text>
                                    ) : (
                                        <TableContainer overflowX="auto">
                                            <Table size="sm" variant="simple" sx={{ tableLayout: 'fixed', width: '100%' }}>
                                                <Thead bg="gray.100">
                                                    <Tr>
                                                        <Th w="110px" borderRight="1px solid" borderColor="gray.200">TIME</Th>
                                                        <Th borderRight="1px solid" borderColor="gray.200">TASKS / ACTIVITY</Th>
                                                        <Th w="40%">NOTES</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {filledSlots.map((slot) => (
                                                        <Tr key={slot.time} verticalAlign="top">
                                                            <Td fontWeight="600" fontSize="xs" borderRight="1px solid" borderColor="gray.200" whiteSpace="nowrap">
                                                                {slot.time}
                                                            </Td>
                                                            <Td fontSize="xs" borderRight="1px solid" borderColor="gray.200" whiteSpace="pre-wrap" wordBreak="break-word">
                                                                {slot.tasks || '—'}
                                                            </Td>
                                                            <Td fontSize="xs" whiteSpace="pre-wrap" wordBreak="break-word" sx={{ overflowWrap: 'anywhere' }}>
                                                                {slot.notes || '—'}
                                                            </Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </TableContainer>
                                    )}
                                </Box>
                            );
                        })
                    )}
                </VStack>
            ) : (
                <TableContainer border="1px solid" borderColor="gray.300" borderRadius="sm" overflowX="auto">
                    <Table size="sm" variant="simple" sx={{ tableLayout: 'fixed', width: '100%' }}>
                        <Thead bg="gray.100">
                            <Tr>
                                <Th
                                    w="110px"
                                    borderRight="1px solid"
                                    borderColor="gray.300"
                                    borderBottom="1px solid"
                                    color="gray.800"
                                    fontSize="xs"
                                >
                                    TIME
                                </Th>
                                <Th
                                    borderRight="1px solid"
                                    borderColor="gray.300"
                                    borderBottom="1px solid"
                                    color="gray.800"
                                    fontSize="xs"
                                >
                                    TASKS / ACTIVITY
                                </Th>
                                <Th
                                    w="40%"
                                    borderBottom="1px solid"
                                    color="gray.800"
                                    borderColor="gray.300"
                                    fontSize="xs"
                                >
                                    NOTES
                                </Th>
                            </Tr>
                        </Thead>
                        <Tbody>
                            {slots.map((slot, idx) => (
                                <Tr key={slot.time} _hover={{ bg: 'gray.50' }} verticalAlign="top">
                                    <Td
                                        bg="gray.50"
                                        fontWeight="600"
                                        fontSize="xs"
                                        color="gray.800"
                                        borderRight="1px solid"
                                        borderColor="gray.300"
                                        whiteSpace="nowrap"
                                        py={2}
                                    >
                                        {slot.time}
                                    </Td>
                                    <Td
                                        p={0}
                                        borderRight="1px solid"
                                        borderColor="gray.300"
                                        whiteSpace="normal"
                                    >
                                        <VerticalCellTextarea
                                            value={slot.tasks}
                                            isReadOnly={!canWrite}
                                            placeholder={canWrite ? 'Enter task / activity...' : ''}
                                            onChange={(e) => handleSlotChange(idx, 'tasks', e.target.value)}
                                        />
                                    </Td>
                                    <Td p={0} whiteSpace="normal">
                                        <VerticalCellTextarea
                                            value={slot.notes}
                                            isReadOnly={!canEditNotes}
                                            placeholder={
                                                !canWrite
                                                    ? ''
                                                    : canEditNotes
                                                    ? 'Notes...'
                                                    : 'Editable on today or past dates only'
                                            }
                                            onChange={(e) => handleSlotChange(idx, 'notes', e.target.value)}
                                        />
                                    </Td>
                                </Tr>
                            ))}
                        </Tbody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    );
};

export default DailySchedule;
