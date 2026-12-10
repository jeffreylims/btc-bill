import { useParams } from 'react-router-dom';

import ChainBillPage from '@client/src/pages/ChainBill/ChainBillPage';

const BillPage = () => {
  const { address = '' } = useParams();
  return <ChainBillPage chain="btc" address={address} />;
};

export default BillPage;
