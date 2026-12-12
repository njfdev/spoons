'use client';

import { useSession } from 'next-auth/react';
import NavBar, { NavbarProvider } from '@/components/navbar';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { GoogleMap, LoadScript, Marker } from '@react-google-maps/api';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import Image from 'next/image';
import Link from 'next/link';
import { isCampusPin, type SubmitKillPayload } from '@/lib/game-rules';
import type { Session } from 'next-auth';
import { trackGameEvent } from '@/lib/analytics';

const center = { lat: 36.01895, lng: -78.920737 };

export default function MyTarget({
  initialFfa,
  roundOver,
}: {
  initialFfa: boolean;
  roundOver: boolean;
}) {
  const { data: session, update: update } = useSession();

  const [showKillForm, setShowKillForm] = useState<boolean>(false);
  const [victimId, setVictimId] = useState<string | null>(null);
  const [showContestForm, setContestForm] = useState(false);
  const [refreshData, setRefreshData] = useState(0);

  const [ffa, setFfa] = useState(initialFfa);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (roundOver) return;
    const refresh = () => {
      fetch('/api/status')
        .then((res) => (res.ok ? res.json() : null))
        .then((game) => {
          if (game) setFfa(game.ffa === true);
        })
        .catch(() => {});
    };
    window.addEventListener('focus', refresh);
    const interval = setInterval(refresh, 30_000);
    return () => {
      window.removeEventListener('focus', refresh);
      clearInterval(interval);
    };
  }, [roundOver]);

  const submitReview = async (action: 'approve' | 'contest') => {
    const id = session?.user.eliminationId;
    if (!id)
      return setReviewError('Refresh to load the current elimination report.');
    setReviewError(null);
    try {
      const response = await fetch(
        action === 'approve' ? '/api/approveKill' : '/api/contestKill',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        }
      );
      if (!response.ok) throw new Error(await getError(response));
      if (action === 'contest') trackGameEvent('elimination_contested');
      setContestForm(false);
      await update();
    } catch (error) {
      setReviewError(
        error instanceof Error ? error.message : 'Unable to review this report.'
      );
    }
  };

  return (
    <main>
      <NavbarProvider>
        <NavBar current={'mytarget'} />
      </NavbarProvider>
      <div className='flex w-full flex-row justify-center p-10 pt-20'>
        <div className='flex w-5/6 flex-col justify-center gap-y-4 lg:w-1/2'>
          {session?.user.killed ? (
            <KilledSection
              session={session}
              setContestForm={setContestForm}
              submitApproveKill={() => submitReview('approve')}
            />
          ) : roundOver ? (
            <p className='text-center text-2xl'>The round has ended.</p>
          ) : ffa ? (
            <FFATargetSection
              setShowKillForm={setShowKillForm}
              setVictimId={setVictimId}
              refreshData={refreshData}
            />
          ) : (
            <TargetSection
              session={session}
              setShowKillForm={setShowKillForm}
            />
          )}
        </div>
      </div>
      {showKillForm && (
        <KillForm
          update={update}
          setShowKillForm={setShowKillForm}
          ffa={ffa}
          victimId={ffa ? victimId : (session?.user.currentTarget ?? null)}
          setRefreshData={setRefreshData}
        />
      )}
      {showContestForm && (
        <ContestForm
          setContestForm={setContestForm}
          submitContestKill={() => submitReview('contest')}
        />
      )}
      {reviewError && (
        <p
          role='alert'
          className='fixed bottom-4 left-4 z-20 rounded bg-red-950 p-4'
        >
          {reviewError}
        </p>
      )}
    </main>
  );
}

async function getError(response: Response) {
  const message = await response.json().catch(() => null);
  return (
    message?.error ?? 'The request could not be completed. Please try again.'
  );
}

function ContestForm({
  setContestForm,
  submitContestKill,
}: {
  setContestForm: (show: boolean) => void;
  submitContestKill: () => void;
}) {
  return (
    <div className='bg-opacity-50 absolute top-0 z-10 h-full w-full bg-black'>
      <div className='flex flex-row justify-center py-4'>
        <div className='bg-opacity-100 z-20 flex w-2/3 flex-row gap-x-4 rounded-md bg-gray-700 p-5'>
          <div className='w-full'>
            <p>
              If this page displays that you were killed, but you in fact are
              still in the game, contesting is your opportunity to report the
              wrong doing. Doing so will require the Spoonmaster to reach out to
              you and the person targeting you to resolve the issue. Please
              ensure that the information in the{' '}
              <Link href='/account'>
                <span className='underline decoration-orange-500 decoration-2'>
                  account page
                </span>
              </Link>{' '}
              is accurate, including your phone number so that you can be
              contacted easily.
            </p>
            <button
              className='my-4 rounded-lg bg-amber-400 p-5'
              onClick={submitContestKill}
            >
              <p className='text-xl text-gray-900'>Contest Kill</p>
            </button>
          </div>
          <button onClick={() => setContestForm(false)} className='h-min'>
            <Image src={'/close.svg'} alt={'Close'} height={32} width={32} />
          </button>
        </div>
      </div>
    </div>
  );
}

const containerStyle = {
  width: '100%',
  height: '700px',
};

const mapOptions = {
  disableDefaultUI: true, // Hides default controls (optional)
  /*styles: [ // This removes all the text and labels on the screen
    {
      featureType: "all",
      elementType: "labels",
      stylers: [{ visibility: "off" }], // Removes all labels
    },
  ],*/
};

function KillForm({
  update,
  setShowKillForm,
  ffa,
  victimId,
  setRefreshData,
}: {
  update: () => void;
  setShowKillForm: (show: boolean) => void;
  ffa: boolean;
  victimId: string | null;
  setRefreshData: (data: number) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState(center);
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [verifyName, setVerifyName] = useState('');
  const mapRef = useRef<google.maps.Map | null>(null);
  const [markerPosition, setMarkerPosition] = useState<typeof center | null>(
    null
  );
  const [sending, setSending] = useState(false);
  const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  const verificationTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setVerifyName(event.target.value);
  };

  const onLoad = (map: google.maps.Map) => {
    mapRef.current = map;
  };

  const handleMapClick = (event: google.maps.MapMouseEvent) => {
    if (event.latLng) {
      const center = mapRef.current?.getCenter();
      if (center) setMapCenter({ lat: center.lat(), lng: center.lng() });
      if (!isCampusPin(event.latLng.lat(), event.latLng.lng())) {
        setError(
          'You can only kill people on campus. You cannot select a location off campus.'
        );
      } else {
        setMarkerPosition({ lat: event.latLng.lat(), lng: event.latLng.lng() });
        setError(null);
      }
    }
  };

  const sendKillData = async () => {
    if (sending) return;
    if (!selectedDate) return setError('Please select a date.');
    if (!markerPosition)
      return setError('Please select the location on the map.');
    const data: SubmitKillPayload = {
      date: selectedDate,
      lat: markerPosition.lat,
      lng: markerPosition.lng,
      verificationName: ffa ? '' : verifyName,
      victimId,
      mode: ffa ? 'ffa' : 'standard',
    };
    setSending(true);
    setError(null);
    try {
      const response = await fetch('/api/submitKill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error(await getError(response));
      trackGameEvent('elimination_submitted', { mode: data.mode });
      setShowKillForm(false);
      await update();
      setRefreshData(Date.now());
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to submit your report.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className='bg-opacity-50 absolute top-0 z-10 h-full w-full bg-black'>
      <div className='flex flex-row justify-center py-4'>
        <div className='bg-opacity-100 z-20 mx-2 flex w-full flex-row gap-x-4 rounded-md bg-gray-700 p-5 lg:mx-0 lg:w-2/3'>
          <div className='flex w-full flex-col gap-x-4 lg:flex-row'>
            <div className='w-full lg:w-1/2'>
              {mapsKey ? (
                <LoadScript
                  googleMapsApiKey={mapsKey}
                  loadingElement={<p>Loading campus map…</p>}
                >
                  <GoogleMap
                    mapContainerStyle={containerStyle}
                    center={mapCenter}
                    zoom={17}
                    onClick={handleMapClick}
                    onLoad={onLoad}
                    options={mapOptions}
                  >
                    {markerPosition && <Marker position={markerPosition} />}
                  </GoogleMap>
                </LoadScript>
              ) : (
                <p>
                  The campus map is unavailable. Contact the Spoonmaster to
                  report the elimination.
                </p>
              )}
            </div>
            <div className='w-full pt-4 lg:w-1/2 lg:pt-0'>
              <p className='text-center text-lg'>
                Please enter the following information and indicate using the
                map on the left where the kill happened.{' '}
              </p>
              {error ? (
                <p className='text-center text-lg text-red-500'>{error}</p>
              ) : null}
              <div className='mx-auto my-5 h-[2px] w-[90%] bg-gray-400'></div>
              <div className='flex flex-col'>
                <p className='py-2 text-lg'>Select the date and time: </p>
                <DatePicker
                  selected={selectedDate}
                  onChange={(date) => setSelectedDate(date)}
                  showTimeSelect
                  timeFormat='h:mm aa'
                  timeIntervals={5}
                  dateFormat='MMMM d, yyyy h:mm aa'
                  className='w-full rounded-md border bg-gray-300 p-2 text-black lg:w-1/2'
                />
                {!ffa && (
                  <>
                    <p className='py-2 text-lg'>
                      Enter the full name of your next target:{' '}
                    </p>
                    <textarea
                      id={'verification'}
                      placeholder='First and last name'
                      onChange={verificationTextChange}
                      className='h-6 resize-none rounded-md bg-gray-300 px-2 text-black'
                    />
                  </>
                )}
                <div>
                  <button
                    className='my-4 rounded-lg bg-green-400 p-5'
                    onClick={sendKillData}
                    disabled={sending || !mapsKey}
                  >
                    <p className='text-xl text-gray-900'>Submit Kill</p>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <button onClick={() => setShowKillForm(false)} className='h-min'>
            <Image src={'/close.svg'} alt={'Close'} height={32} width={32} />
          </button>
        </div>
      </div>
    </div>
  );
}

function KilledSection({
  session,
  setContestForm,
  submitApproveKill,
}: {
  session: Session | null;
  setContestForm: (show: boolean) => void;
  submitApproveKill: () => void;
}) {
  return (
    <>
      <p className='w-full text-center text-5xl'>
        Killed By:
        <span className='font-semibold'> {session?.user.killedByName}</span>
      </p>
      {session?.user.approvedKill ? (
        <p className='text-center text-lg'>
          You have been killed in the game of spoons. The kill has been approved
          and you are out of the game.{' '}
        </p>
      ) : session?.user.contesting ? (
        <p className='text-center text-lg'>
          Unfortunately, you have been killed in the game of spoons. You have
          already submitted a request to contest and will be contacted shortly
          about that. If the kill is correct, please{' '}
          <button onClick={submitApproveKill}>
            <span className='underline decoration-green-600 decoration-2'>
              click here to approve the kill
            </span>
          </button>
          .
        </p>
      ) : (
        <p className='text-center text-lg'>
          Unfortunately, you have been killed in the game of spoons. If you
          disagree with this outcome, you can{' '}
          <button onClick={() => setContestForm(true)}>
            <span className='underline decoration-orange-500 decoration-2'>
              {' '}
              contest by clicking here
            </span>
          </button>
          . If this is correct, please{' '}
          <button onClick={submitApproveKill}>
            <span className='underline decoration-green-600 decoration-2'>
              click here to approve the kill
            </span>
          </button>
          .
        </p>
      )}
    </>
  );
}

function TargetSection({
  session,
  setShowKillForm,
}: {
  session: Session | null;
  setShowKillForm: (show: boolean) => void;
}) {
  if (!session?.user.currentTarget) {
    return <p className='text-center text-2xl'>You have no active target.</p>;
  }
  return (
    <>
      <p className='w-full text-center text-5xl'>
        Current Target:
        <span className='font-semibold'>
          {' '}
          {session?.user.currentTargetName}
        </span>
      </p>
      <button
        className='mx-auto w-1/2 rounded-lg bg-green-400 p-5'
        onClick={() => setShowKillForm(true)}
      >
        <p className='text-xl text-gray-900'>Submit Kill</p>
      </button>
    </>
  );
}

function FFATargetSection({
  refreshData,
  setShowKillForm,
  setVictimId,
}: {
  refreshData: number;
  setShowKillForm: (show: boolean) => void;
  setVictimId: (id: string) => void;
}) {
  const [chopping, setChopping] = useState<
    { firstName: string; lastName: string; id: number }[]
  >([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/choppingBlock')
      .then(async (r) => {
        if (!r.ok) throw new Error(await getError(r));
        setChopping(await r.json());
      })
      .catch(() =>
        setError('Could not load eligible players. Refresh to try again.')
      );
  }, [refreshData]);

  return (
    <>
      <p className='w-full text-center text-5xl'>Submit Kill:</p>
      <div className='p-4'>
        <label
          htmlFor='player-select'
          className='mb-2 block text-lg font-semibold'
        >
          Select a Player:
        </label>
        <select
          id='player-select'
          className='w-full rounded border bg-stone-700 px-4 py-2'
          value={selectedPlayer || ''}
          onChange={(e) => {
            setSelectedPlayer(e.target.value);
            setVictimId(e.target.value);
            setError(null);
          }}
        >
          <option value=''>Choose a player</option>
          {chopping.map((player) => (
            <option key={player.id} value={player.id}>
              {player.firstName} {player.lastName}
            </option>
          ))}
        </select>

        {error && <div className='mt-2 text-center text-red-500'>{error}</div>}

        <div className='flex flex-row justify-center'>
          <button
            onClick={() => setShowKillForm(true)}
            disabled={!selectedPlayer}
            className={`mx-auto mt-4 w-1/2 rounded-lg p-5 ${selectedPlayer ? 'bg-green-400' : 'border-2 border-gray-400'}`}
          >
            <p
              className={`text-xl ${selectedPlayer ? 'text-gray-900' : 'text-white'}`}
            >
              Submit Kill
            </p>
          </button>
        </div>
      </div>
    </>
  );
}
