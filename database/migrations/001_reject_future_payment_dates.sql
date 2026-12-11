CREATE OR REPLACE PROCEDURE school.record_fee_payment(
    IN p_voucher_id BIGINT,
    IN p_payment_amount NUMERIC,
    IN p_paid_date DATE,
    IN p_recorded_by BIGINT
)
LANGUAGE plpgsql
SET search_path = school, pg_temp
AS $$
DECLARE
    voucher fee_voucher%ROWTYPE;
    actor_role TEXT;
    current_user_id TEXT := NULLIF(current_setting('school.current_user_id', TRUE), '');
BEGIN
    PERFORM assert_current_role(ARRAY['accounts_officer', 'administrator']);

    IF p_paid_date > CURRENT_DATE THEN
        RAISE EXCEPTION 'Payment date cannot be in the future'
            USING ERRCODE = '23514';
    END IF;

    IF current_user_id IS NULL OR current_user_id <> p_recorded_by::TEXT THEN
        RAISE EXCEPTION 'The recorded-by user must match the authenticated user'
            USING ERRCODE = '42501';
    END IF;

    SELECT role
    INTO actor_role
    FROM app_user
    WHERE user_id = p_recorded_by
      AND is_active;

    IF actor_role IS DISTINCT FROM NULLIF(current_setting('school.current_role', TRUE), '') THEN
        RAISE EXCEPTION 'Authenticated user role does not match the database operation role'
            USING ERRCODE = '42501';
    END IF;

    SELECT *
    INTO voucher
    FROM fee_voucher
    WHERE voucher_id = p_voucher_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Fee voucher % does not exist', p_voucher_id
            USING ERRCODE = 'P0002';
    END IF;

    IF p_payment_amount <= 0
       OR voucher.paid_amount + p_payment_amount > voucher.amount - voucher.discount_amount THEN
        RAISE EXCEPTION 'Payment must be positive and cannot exceed the outstanding balance'
            USING ERRCODE = '23514';
    END IF;

    UPDATE fee_voucher
    SET paid_amount = paid_amount + p_payment_amount,
        paid_date = p_paid_date,
        recorded_by = p_recorded_by
    WHERE voucher_id = p_voucher_id;
END;
$$;
