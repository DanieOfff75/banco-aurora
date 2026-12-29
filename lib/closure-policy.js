export function closureBlockReason(state){
 if(BigInt(state.loanDebt)>0n||BigInt(state.cardDebt)>0n)return 'Existen adeudos pendientes en créditos o tarjetas de crédito.';
 if(BigInt(state.balance)!==0n)return 'La cuenta debe quedar exactamente en $0.00.';
 if(Number(state.paymentAgreements)>0)return 'Hay acuerdos de pago programado vinculados a esta cuenta.';
 return null;
}
