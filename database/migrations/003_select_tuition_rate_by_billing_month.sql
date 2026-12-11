CREATE OR REPLACE PROCEDURE school.generate_tuition_voucher(
    IN p_student_id BIGINT,
    IN p_billing_month DATE,
    IN p_due_date DATE,
    IN p_delivery_mode TEXT,
    IN p_discount_amount NUMERIC,
    IN p_discount_reason TEXT,
    INOUT p_voucher_id BIGINT
)
LANGUAGE plpgsql
SET search_path = school, pg_temp
AS $$
DECLARE
    student_grade SMALLINT;
    configured_amount NUMERIC(12, 2);
BEGIN
    PERFORM assert_current_role(ARRAY['accounts_officer', 'administrator']);

    IF p_billing_month <> date_trunc('month', p_billing_month)::DATE THEN
        RAISE EXCEPTION 'Billing month must be the first day of a month'
            USING ERRCODE = '23514';
    END IF;

    SELECT grade_no
    INTO student_grade
    FROM student
    WHERE student_id = p_student_id
      AND status = 'active'
    FOR SHARE;

    IF student_grade IS NULL THEN
        RAISE EXCEPTION 'An active student is required for a tuition voucher'
            USING ERRCODE = '23514';
    END IF;

    SELECT amount
    INTO configured_amount
    FROM grade_fee_rate
    WHERE grade_no = student_grade
      AND fee_type = 'tuition'
      AND effective_from <= p_billing_month
      AND (effective_to IS NULL OR effective_to >= p_billing_month)
    ORDER BY effective_from DESC
    LIMIT 1;

    IF configured_amount IS NULL THEN
        RAISE EXCEPTION 'No tuition fee is configured for Grade % in billing month %',
            student_grade, p_billing_month
            USING ERRCODE = '23514';
    END IF;

    INSERT INTO fee_voucher (
        student_id,
        fee_type,
        billing_month,
        amount,
        discount_amount,
        discount_reason,
        due_date,
        delivery_mode
    )
    VALUES (
        p_student_id,
        'tuition',
        p_billing_month,
        configured_amount,
        p_discount_amount,
        p_discount_reason,
        p_due_date,
        p_delivery_mode
    )
    RETURNING voucher_id INTO p_voucher_id;
END;
$$;
